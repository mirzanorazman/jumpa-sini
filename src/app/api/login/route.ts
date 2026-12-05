import { NextResponse } from "next/server";
import { authEnv, cleanName, issueSession } from "@/lib/auth";
import { atLimit, hit } from "@/lib/ratelimit";
import { passcodeMatches } from "@/lib/session";
import { getStore } from "@/lib/store";

export async function POST(req: Request) {
  // Vercel overwrites x-forwarded-for, so this can't be spoofed there.
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const store = getStore();
  if (!(await hit(store, "loginPerIp", ip))) {
    return NextResponse.json({ error: "Too many tries. Wait a minute." }, { status: 429 });
  }
  // Guessing spread over many IPs: after enough wrong passcodes, pause new logins.
  // Existing sessions keep working; change GROUP_PASSCODE if this keeps happening.
  if (await atLimit(store, "loginFailures", "all")) {
    return NextResponse.json({ error: "Too many wrong passcodes lately. Login is paused, try again in an hour." }, { status: 429 });
  }

  const data = (await req.json().catch(() => ({}))) as { passcode?: unknown; name?: unknown };
  const name = cleanName(data.name);
  if (!name) return NextResponse.json({ error: "Enter your name" }, { status: 400 });
  if (typeof data.passcode !== "string" || !passcodeMatches(data.passcode, authEnv().passcode)) {
    await hit(store, "loginFailures", "all");
    return NextResponse.json({ error: "Wrong passcode" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  await issueSession(res, crypto.randomUUID(), name);
  return res;
}
