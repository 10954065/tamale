const PLACEHOLDER_ORIGIN = "http://placeholder.invalid";

/**
 * Returns a same-site path from untrusted input such as a `callbackUrl` query value,
 * or the fallback. Rejects absolute URLs, protocol-relative URLs ("//evil.example"),
 * backslash tricks ("/\\evil.example") and control characters.
 */
export function safeCallbackPath(value: unknown, fallback = "/portal"): string {
  if (typeof value !== "string" || value.length === 0 || value.length > 2048) return fallback;
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return fallback;
  try {
    const url = new URL(value, PLACEHOLDER_ORIGIN);
    if (url.origin !== PLACEHOLDER_ORIGIN) return fallback;
    const path = `${url.pathname}${url.search}${url.hash}`;
    // Parsing resolves dot segments, so "/.//evil.example" or "/a/..//evil.example"
    // comes out as "//evil.example": check the result as well as the input.
    if (path.startsWith("//") || path.includes("\\")) return fallback;
    return path;
  } catch {
    return fallback;
  }
}
