import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_MAX_AGE_S, type Session, passcodeVersion, signSession, verifySession } from "./session";

export function authEnv() {
  const secret = process.env.SESSION_SECRET;
  const passcode = process.env.GROUP_PASSCODE;
  if (!secret || secret.length < 16 || !passcode) {
    throw new Error("Set GROUP_PASSCODE and SESSION_SECRET (16+ chars) in the environment.");
  }
  return { secret, passcode };
}

export async function currentSession(): Promise<Session | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return verifySession(token, authEnv());
}

/** For route handlers: the session, or a 401 response to return. */
export async function requireSession(): Promise<Session | NextResponse> {
  const s = await currentSession();
  return s ?? NextResponse.json({ error: "Not logged in" }, { status: 401 });
}

export async function issueSession(res: NextResponse, deviceId: string, name: string) {
  const { secret, passcode } = authEnv();
  const token = await signSession(
    { deviceId, name, pv: await passcodeVersion(passcode, secret), iat: Date.now() },
    secret,
  );
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_S,
  });
}

export function cleanName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const n = raw.replace(/\s+/g, " ").trim().slice(0, 24);
  return n.length ? n : null;
}
