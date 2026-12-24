import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic route protection. Only checks that a session cookie is present so that
 * signed-out visitors are sent to the login page quickly. Real authorisation is always
 * enforced server-side in pages, server actions and route handlers (see lib/auth/session).
 */
const SESSION_COOKIE_PREFIXES = ["authjs.session-token", "__Secure-authjs.session-token"];
const PUBLIC_PORTAL_PATHS = ["/portal/login", "/portal/signup"];

function hasSessionCookie(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some(({ name }) => SESSION_COOKIE_PREFIXES.some((prefix) => name === prefix || name.startsWith(`${prefix}.`)));
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (PUBLIC_PORTAL_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))) {
    return NextResponse.next();
  }
  if (hasSessionCookie(request)) return NextResponse.next();

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/portal/login";
  loginUrl.search = `?callbackUrl=${encodeURIComponent(`${pathname}${search}`)}`;
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/admin/:path*", "/portal/:path*"],
};
