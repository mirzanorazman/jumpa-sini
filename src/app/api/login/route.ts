import { NextResponse } from "next/server";
import { authEnv, cleanName, issueSession } from "@/lib/auth";
import { passcodeMatches } from "@/lib/session";
import { getStore } from "@/lib/store";

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const store = getStore();
  const minute = Math.floor(Date.now() / 60_000);
  const attempts = await store.incrby(`ratelimit:login:${ip}:${minute}`, 1, 120);
  if (attempts > 5) {
    return NextResponse.json({ error: "Too many tries. Wait a minute." }, { status: 429 });
  }

  const data = (await req.json().catch(() => ({}))) as { passcode?: unknown; name?: unknown };
  const name = cleanName(data.name);
  if (!name) return NextResponse.json({ error: "Enter your name" }, { status: 400 });
  if (typeof data.passcode !== "string" || !passcodeMatches(data.passcode, authEnv().passcode)) {
    return NextResponse.json({ error: "Wrong passcode" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  await issueSession(res, crypto.randomUUID(), name);
  return res;
}
