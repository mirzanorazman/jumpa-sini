import { type NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

/**
 * Optimistic gate: everything except the login page/API needs a valid session cookie.
 * Route handlers re-check the session themselves.
 */
export async function proxy(req: NextRequest) {
  const secret = process.env.SESSION_SECRET ?? "";
  const passcode = process.env.GROUP_PASSCODE ?? "";
  const ok =
    secret && passcode && (await verifySession(req.cookies.get(SESSION_COOKIE)?.value, { secret, passcode }));
  if (ok) return NextResponse.next();

  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  const next = req.nextUrl.pathname + req.nextUrl.search;
  if (next !== "/") url.searchParams.set("next", next);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!login|api/login|api/logout|_next/|favicon.ico|icon|apple-icon|manifest.webmanifest|robots.txt|street-map).*)"],
};
