import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { buildContentSecurityPolicy, servedOverHttps } from "@/lib/security/csp";

/**
 * Runs for /admin and /portal only.
 *
 * 1. Optimistic route protection: signed-out visitors are sent to the login page
 *    quickly. This only checks that a session cookie exists; real authorisation is
 *    always enforced server-side in pages, server actions and route handlers
 *    (see lib/auth/session).
 * 2. Users signed in with a temporary password are sent to change it. Pages enforce
 *    this too (lib/auth/session), but with Cache Components a redirect thrown while a
 *    page renders reaches the browser as a client-side redirect that the router can
 *    replay after the password is changed. An HTTP redirect here avoids that.
 * 3. A per-request nonce Content Security Policy (these pages are always dynamic).
 * 4. Responses carrying personal data are never stored by shared caches.
 */
const SECURE_SESSION_COOKIE = "__Secure-authjs.session-token";
const SESSION_COOKIE_PREFIXES = ["authjs.session-token", SECURE_SESSION_COOKIE];
const PUBLIC_PORTAL_PATHS = ["/portal/login", "/portal/signup", "/portal/forgot-password", "/portal/reset-password"];
/** Must match CHANGE_PASSWORD_PATH in lib/auth/session (not imported: that module needs the database). */
const CHANGE_PASSWORD_PATH = "/portal/change-password";

function hasSessionCookie(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some(({ name }) => SESSION_COOKIE_PREFIXES.some((prefix) => name === prefix || name.startsWith(`${prefix}.`)));
}

function isPublicPortalPath(pathname: string): boolean {
  return PUBLIC_PORTAL_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/** Whether the session token was issued for a temporary password that must be replaced first. */
async function hasPendingPasswordChange(request: NextRequest): Promise<boolean> {
  const secret = process.env.AUTH_SECRET;
  if (!secret) return false;
  const secureCookie = request.cookies.getAll().some(({ name }) => name.startsWith(SECURE_SESSION_COOKIE));
  const token = await getToken({ req: request, secret, secureCookie });
  return token?.mcp === true;
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (!isPublicPortalPath(pathname)) {
    if (!hasSessionCookie(request)) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/portal/login";
      loginUrl.search = `?callbackUrl=${encodeURIComponent(`${pathname}${search}`)}`;
      return NextResponse.redirect(loginUrl);
    }
    if (pathname !== CHANGE_PASSWORD_PATH && (await hasPendingPasswordChange(request))) {
      const changeUrl = request.nextUrl.clone();
      changeUrl.pathname = CHANGE_PASSWORD_PATH;
      changeUrl.search = "";
      return NextResponse.redirect(changeUrl);
    }
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV !== "production";
  const policy = buildContentSecurityPolicy({ nonce, isDev, upgradeInsecureRequests: !isDev && servedOverHttps() });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", policy);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", policy);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/portal/:path*"],
};
