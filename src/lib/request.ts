import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { appUrl, ipHashSalt } from "@/lib/env";

/**
 * Client IP from headers that a trusted proxy controls. The left-most
 * X-Forwarded-For entry is client-supplied and is never trusted.
 *
 * - On Vercel, the platform overwrites x-real-ip / x-vercel-forwarded-for.
 * - Behind your own reverse proxies, set TRUSTED_PROXY_HOPS to the number of proxies
 *   that append to X-Forwarded-For; the address added by the outermost one is used.
 * - Otherwise the address is unknown (null) and per-IP limits are skipped.
 */
export function clientIpFromHeaders(headerList: Headers): string | null {
  if (process.env.VERCEL) {
    const value =
      headerList.get("x-vercel-forwarded-for") ?? headerList.get("x-real-ip") ?? headerList.get("x-forwarded-for");
    return value?.split(",")[0]?.trim() || null;
  }
  const hops = Number.parseInt(process.env.TRUSTED_PROXY_HOPS ?? "0", 10);
  if (!Number.isInteger(hops) || hops <= 0) return null;
  const entries = (headerList.get("x-forwarded-for") ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (entries.length < hops) return null;
  return entries[entries.length - hops] ?? null;
}

export async function clientIp(): Promise<string | null> {
  return clientIpFromHeaders(await headers());
}

/** Salted SHA-256 used for IP addresses and other identifiers in logs and rate-limit keys. */
export function hashIdentifier(value: string): string {
  return createHash("sha256").update(`${ipHashSalt()}:${value}`).digest("hex").slice(0, 32);
}

export function hashIp(ip: string | null): string | null {
  return ip ? hashIdentifier(ip) : null;
}

export async function clientIpHash(): Promise<string | null> {
  return hashIp(await clientIp());
}

export async function clientUserAgent(): Promise<string | undefined> {
  const headerList = await headers();
  return headerList.get("user-agent")?.slice(0, 300) ?? undefined;
}

/**
 * Rejects cross-site state-changing requests to route handlers. Uses Fetch Metadata
 * where the browser sends it, otherwise requires an Origin equal to APP_URL.
 * (Server Actions receive equivalent protection from Next.js.)
 */
export function isSameOrigin(request: Request): boolean {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite) return fetchSite === "same-origin";
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(appUrl()).origin;
  } catch {
    return false;
  }
}
