/**
 * Signed session cookie. Web Crypto only, so it runs in proxy, route handlers and tests.
 * Payload carries a fingerprint of the current passcode: change GROUP_PASSCODE and every
 * existing cookie stops verifying (everyone is logged out).
 */

export const SESSION_COOKIE = "js_session";
export const SESSION_MAX_AGE_S = 90 * 24 * 3600;

export type Session = { deviceId: string; name: string; pv: string; iat: number };

const enc = new TextEncoder();

function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string): Uint8Array {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function hmac(secret: string, data: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

/** Short fingerprint of the passcode (keyed by the secret, so it leaks nothing). */
export async function passcodeVersion(passcode: string, secret: string): Promise<string> {
  return b64url(await hmac(secret, `pv:${passcode}`)).slice(0, 16);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function signSession(s: Session, secret: string): Promise<string> {
  const body = b64url(enc.encode(JSON.stringify(s)));
  const sig = b64url(await hmac(secret, body));
  return `${body}.${sig}`;
}

export async function verifySession(
  token: string | undefined,
  opts: { secret: string; passcode: string; now?: number },
): Promise<Session | null> {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = b64url(await hmac(opts.secret, body));
  if (!timingSafeEqual(sig, expected)) return null;
  let s: Session;
  try {
    s = JSON.parse(new TextDecoder().decode(fromB64url(body)));
  } catch {
    return null;
  }
  const now = opts.now ?? Date.now();
  if (typeof s.iat !== "number" || now - s.iat > SESSION_MAX_AGE_S * 1000) return null;
  if (s.pv !== (await passcodeVersion(opts.passcode, opts.secret))) return null;
  if (!s.deviceId || typeof s.name !== "string") return null;
  return s;
}

export function passcodeMatches(input: string, passcode: string): boolean {
  // Normalise case/whitespace — it gets typed on phones from a chat message.
  const norm = (v: string) => v.trim().toLowerCase();
  return timingSafeEqual(norm(input), norm(passcode));
}
