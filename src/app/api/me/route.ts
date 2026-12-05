import { NextResponse } from "next/server";
import { cleanName, issueSession } from "@/lib/auth";
import { authed } from "@/lib/api";

export const GET = authed(async (_req, s) => NextResponse.json({ deviceId: s.deviceId, name: s.name }));

/** Change display name: re-issue the cookie, same device id. */
export const PATCH = authed(async (req, s) => {
  const data = (await req.json().catch(() => ({}))) as { name?: unknown };
  const name = cleanName(data.name);
  if (!name) return NextResponse.json({ error: "Enter your name" }, { status: 400 });
  const res = NextResponse.json({ deviceId: s.deviceId, name });
  await issueSession(res, s.deviceId, name);
  return res;
});
