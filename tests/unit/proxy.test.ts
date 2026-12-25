import { encode } from "next-auth/jwt";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { proxy } from "@/proxy";

const SECRET = "unit-test-secret-not-used-anywhere-else";
const SESSION_COOKIE = "authjs.session-token";
const SECURE_SESSION_COOKIE = "__Secure-authjs.session-token";
const ORIGIN = "http://localhost:3000";

async function sessionCookie(claims: Record<string, unknown>, name = SESSION_COOKIE, secret = SECRET): Promise<string> {
  const token = await encode({ token: { uid: "user-1", sv: 1, ...claims }, secret, salt: name });
  return `${name}=${token}`;
}

function request(path: string, cookie?: string): NextRequest {
  return new NextRequest(new URL(path, ORIGIN), { headers: cookie ? { cookie } : {} });
}

beforeEach(() => {
  vi.stubEnv("AUTH_SECRET", SECRET);
  vi.stubEnv("APP_URL", "http://localhost:3000");
});

describe("proxy", () => {
  it("sends signed-out visitors to the login page with a callback", async () => {
    const response = await proxy(request("/portal/roster?team=a"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(`${ORIGIN}/portal/login?callbackUrl=%2Fportal%2Froster%3Fteam%3Da`);
  });

  it("serves the sign-in pages without a session, with a nonce CSP and no shared caching", async () => {
    const response = await proxy(request("/portal/login"));
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("content-security-policy")).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("sends a session on a temporary password to change it, from any protected page", async () => {
    const cookie = await sessionCookie({ mcp: true });
    for (const path of ["/portal/dashboard", "/portal/profile?tab=security", "/admin"]) {
      const response = await proxy(request(path, cookie));
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(`${ORIGIN}/portal/change-password`);
    }
  });

  it("lets a session on a temporary password open the change-password page", async () => {
    const response = await proxy(request("/portal/change-password", await sessionCookie({ mcp: true })));
    expect(response.headers.get("location")).toBeNull();
  });

  it("reads the secure session cookie used over HTTPS", async () => {
    const cookie = await sessionCookie({ mcp: true }, SECURE_SESSION_COOKIE);
    const response = await proxy(request("/portal/dashboard", cookie));
    expect(response.headers.get("location")).toBe(`${ORIGIN}/portal/change-password`);
  });

  it("passes ordinary sessions through", async () => {
    for (const claims of [{ mcp: false }, {}]) {
      const response = await proxy(request("/portal/dashboard", await sessionCookie(claims)));
      expect(response.headers.get("location")).toBeNull();
    }
  });

  it("ignores a pending-change claim in a token it cannot verify", async () => {
    // A forged token is left to the page guards, which reject it as signed out.
    const forged = await sessionCookie({ mcp: true }, SESSION_COOKIE, "some-other-secret");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await proxy(request("/portal/dashboard", forged));
    expect(response.headers.get("location")).toBeNull();
  });
});
