import { db } from "@/lib/db";
import { AppError } from "@/lib/actions";

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  limit: number;
  retryAfterSeconds: number;
}

/**
 * Fixed-window rate limiter backed by PostgreSQL so it works across serverless instances.
 * A single atomic upsert increments the bucket for the current window.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
  const windowMs = windowSeconds * 1000;
  const nowMs = Date.now();
  const windowStart = new Date(Math.floor(nowMs / windowMs) * windowMs);

  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimitBucket" ("key", "windowStart", "count", "updatedAt")
    VALUES (${key}, ${windowStart}, 1, now())
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "RateLimitBucket"."windowStart" = EXCLUDED."windowStart" THEN "RateLimitBucket"."count" + 1
        ELSE 1
      END,
      "windowStart" = EXCLUDED."windowStart",
      "updatedAt" = now()
    RETURNING "count"`;

  const count = Number(rows[0]?.count ?? 1);
  const retryAfterSeconds = Math.ceil((windowStart.getTime() + windowMs - nowMs) / 1000);

  // Opportunistic cleanup of stale buckets (roughly 1% of calls).
  if (Math.random() < 0.01) {
    void db.rateLimitBucket
      .deleteMany({ where: { updatedAt: { lt: new Date(nowMs - 24 * 60 * 60 * 1000) } } })
      .catch((error: unknown) => console.error("[rate-limit] cleanup failed", error));
  }

  return { allowed: count <= limit, count, limit, retryAfterSeconds };
}

/**
 * Per-address limit. Skipped when the client address is unknown (no trusted proxy
 * configured), so visitors are never pooled into one shared bucket.
 */
export async function enforceIpRateLimit(
  scope: string,
  ipHash: string | null,
  limit: number,
  windowSeconds: number,
): Promise<void> {
  if (!ipHash) return;
  await enforceRateLimit(`${scope}:ip:${ipHash}`, limit, windowSeconds);
}

/** Throws a user-facing error when the limit is exceeded. */
export async function enforceRateLimit(key: string, limit: number, windowSeconds: number): Promise<void> {
  const result = await rateLimit(key, limit, windowSeconds);
  if (!result.allowed) {
    const minutes = Math.max(1, Math.ceil(result.retryAfterSeconds / 60));
    throw new AppError(`Too many attempts. Please wait about ${minutes} minute(s) and try again.`, "RATE_LIMITED");
  }
}
