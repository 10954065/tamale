import { createHash, randomBytes } from "node:crypto";

/** How long an emailed password reset link stays valid. */
export const RESET_TOKEN_TTL_MINUTES = 60;

const TOKEN_BYTES = 32;
/** 32 random bytes encoded as unpadded base64url. */
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export interface ResetToken {
  /** Sent to the user in the reset link. Never stored. */
  token: string;
  /** Stored in the database and used to look the token up. */
  tokenHash: string;
}

export function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateResetToken(): ResetToken {
  const token = randomBytes(TOKEN_BYTES).toString("base64url");
  return { token, tokenHash: hashResetToken(token) };
}

/** Cheap shape check so malformed input never reaches the database. */
export function isWellFormedResetToken(value: unknown): value is string {
  return typeof value === "string" && TOKEN_PATTERN.test(value);
}

export function resetTokenExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + RESET_TOKEN_TTL_MINUTES * 60 * 1000);
}
