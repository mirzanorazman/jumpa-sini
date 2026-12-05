/**
 * Where to go after login. Only same-origin paths: a "starts with /" check is not enough,
 * because browsers read "/\evil.com" as "//evil.com", which is another site.
 */
export function safeNext(next: string | null, origin: string): string {
  if (!next) return "/";
  try {
    const u = new URL(next, origin);
    if (u.origin !== origin) return "/";
    return u.pathname + u.search + u.hash;
  } catch {
    return "/";
  }
}
