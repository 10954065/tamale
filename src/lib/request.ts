import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { ipHashSalt } from "@/lib/env";

/** Best-effort client IP from proxy headers. Only ever stored hashed. */
export async function clientIp(): Promise<string> {
  const headerList = await headers();
  const forwarded = headerList.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return headerList.get("x-real-ip")?.trim() ?? "unknown";
}

export function hashIp(ip: string): string {
  return createHash("sha256").update(`${ipHashSalt()}:${ip}`).digest("hex").slice(0, 32);
}

export async function clientIpHash(): Promise<string> {
  return hashIp(await clientIp());
}

export async function clientUserAgent(): Promise<string | undefined> {
  const headerList = await headers();
  return headerList.get("user-agent")?.slice(0, 300) ?? undefined;
}

/**
 * Rejects cross-site state-changing requests to route handlers.
 * (Server Actions already receive equivalent origin protection from Next.js.)
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
