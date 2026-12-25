import { afterEach, describe, expect, it, vi } from "vitest";
import { safeCallbackPath } from "@/lib/safe-redirect";
import { clientIpFromHeaders, isSameOrigin } from "@/lib/request";
import { redactForAudit } from "@/lib/audit";
import { buildContentSecurityPolicy, servedOverHttps } from "@/lib/security/csp";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("safeCallbackPath", () => {
  it("keeps same-site paths with query strings", () => {
    expect(safeCallbackPath("/admin/teams?status=pending")).toBe("/admin/teams?status=pending");
  });

  it.each([
    "https://evil.example/phish",
    "//evil.example",
    "/\\evil.example",
    "\\\\evil.example",
    "javascript:alert(1)",
    "/admin\u0000",
    "",
    // Dot segments that resolve to a protocol-relative URL.
    "/.//evil.example",
    "/..//evil.example",
    "/a/..//evil.example",
    "/%2e//evil.example",
    "/%2E%2E//evil.example/x?y=1",
    "/portal/../..//evil.example",
  ])("rejects %j", (value) => {
    expect(safeCallbackPath(value, "/portal")).toBe("/portal");
  });

  it("resolves harmless dot segments to a same-site path", () => {
    expect(safeCallbackPath("/portal/./profile")).toBe("/portal/profile");
    expect(safeCallbackPath("/portal/team/../roster?team=a")).toBe("/portal/roster?team=a");
  });

  it("rejects non-string input", () => {
    expect(safeCallbackPath(undefined)).toBe("/portal");
    expect(safeCallbackPath(["/admin"])).toBe("/portal");
  });
});

describe("clientIpFromHeaders", () => {
  it("never trusts X-Forwarded-For without a configured proxy", () => {
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("TRUSTED_PROXY_HOPS", "0");
    expect(clientIpFromHeaders(new Headers({ "x-forwarded-for": "6.6.6.6" }))).toBeNull();
  });

  it("uses the entry appended by the trusted proxy, ignoring spoofed prefixes", () => {
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("TRUSTED_PROXY_HOPS", "1");
    const headers = new Headers({ "x-forwarded-for": "6.6.6.6, 41.66.1.20" });
    expect(clientIpFromHeaders(headers)).toBe("41.66.1.20");
  });

  it("uses the platform header on Vercel", () => {
    vi.stubEnv("VERCEL", "1");
    expect(clientIpFromHeaders(new Headers({ "x-real-ip": "41.66.1.20" }))).toBe("41.66.1.20");
  });
});

describe("isSameOrigin", () => {
  it("accepts same-origin fetch metadata", () => {
    const request = new Request("http://localhost:3000/api/x", { method: "POST", headers: { "sec-fetch-site": "same-origin" } });
    expect(isSameOrigin(request)).toBe(true);
  });

  it("rejects cross-site fetch metadata", () => {
    const request = new Request("http://localhost:3000/api/x", { method: "POST", headers: { "sec-fetch-site": "cross-site" } });
    expect(isSameOrigin(request)).toBe(false);
  });

  it("requires an Origin header when fetch metadata is absent", () => {
    vi.stubEnv("APP_URL", "https://tournament.example.org");
    expect(isSameOrigin(new Request("https://tournament.example.org/api/x", { method: "POST" }))).toBe(false);
    const good = new Request("https://tournament.example.org/api/x", {
      method: "POST",
      headers: { origin: "https://tournament.example.org" },
    });
    expect(isSameOrigin(good)).toBe(true);
  });
});

describe("redactForAudit", () => {
  it("removes credentials and personal data at any depth", () => {
    const redacted = redactForAudit({
      id: "p1",
      firstName: "Amina",
      passwordHash: "x",
      idNumber: "GHA-000",
      phone: "0200000000",
      dateOfBirth: "2001-01-01",
      emergencyContact: { name: "A", phone: "0240000000" },
      nested: { ghanaCardNumber: "GHA-1" },
    }) as Record<string, unknown>;

    expect(redacted).toMatchObject({
      id: "p1",
      firstName: "Amina",
      passwordHash: "[redacted]",
      idNumber: "[redacted]",
      phone: "[redacted]",
      dateOfBirth: "[redacted]",
      emergencyContact: "[redacted]",
      nested: { ghanaCardNumber: "[redacted]" },
    });
  });

  it("returns undefined for empty input", () => {
    expect(redactForAudit(null)).toBeUndefined();
  });
});

describe("buildContentSecurityPolicy", () => {
  it("uses a nonce and strict-dynamic for authenticated areas", () => {
    const policy = buildContentSecurityPolicy({ nonce: "abc123", isDev: false, upgradeInsecureRequests: true });
    expect(policy).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(policy).not.toContain("'unsafe-eval'");
    expect(policy).toContain("object-src 'none'");
  });

  it("does not allow arbitrary https image hosts", () => {
    const policy = buildContentSecurityPolicy({ isDev: false, upgradeInsecureRequests: true });
    expect(policy).not.toMatch(/img-src[^;]* https:(;|\s|$)/);
  });

  it("asks for HTTPS upgrades only when told the site is served over HTTPS", () => {
    expect(buildContentSecurityPolicy({ isDev: false, upgradeInsecureRequests: true })).toContain("upgrade-insecure-requests");
    expect(buildContentSecurityPolicy({ isDev: false, upgradeInsecureRequests: false })).not.toContain(
      "upgrade-insecure-requests",
    );
  });
});

describe("servedOverHttps", () => {
  it("follows the scheme of APP_URL when it is set", () => {
    vi.stubEnv("VERCEL_URL", "example.vercel.app");
    vi.stubEnv("APP_URL", "http://localhost:3000");
    expect(servedOverHttps()).toBe(false);
    vi.stubEnv("APP_URL", "HTTPS://tournament.example.org");
    expect(servedOverHttps()).toBe(true);
  });

  it("treats a Vercel address as HTTPS when APP_URL is not set", () => {
    vi.stubEnv("APP_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
    vi.stubEnv("VERCEL_URL", "example.vercel.app");
    expect(servedOverHttps()).toBe(true);
  });

  it("is false with no address configured", () => {
    vi.stubEnv("APP_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
    vi.stubEnv("VERCEL_URL", "");
    expect(servedOverHttps()).toBe(false);
  });
});
