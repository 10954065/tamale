import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { db } from "@/lib/db";

type AuditClient = PrismaClient | Prisma.TransactionClient;

export interface AuditEntry {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  before?: unknown;
  after?: unknown;
  ipHash?: string | null;
}

/**
 * Keys whose values must never be written into audit history: credentials and the
 * personal data protected under Act 843 (identification, contact numbers, dates of
 * birth, emergency contacts, addresses). Matched case-insensitively at any depth.
 */
const REDACTED_KEY_PATTERN =
  /pass(word)?|hash|token|secret|^id(number|type)?$|idnumber|national|ghanacard|passport|phone|mobile|dateofbirth|^dob$|birth|emergency|address|licence/i;

const ALWAYS_KEPT_KEYS = new Set(["id", "userId", "teamId", "participantId", "registrationId", "editionId"]);

export function isRedactedAuditKey(key: string): boolean {
  return !ALWAYS_KEPT_KEYS.has(key) && REDACTED_KEY_PATTERN.test(key);
}

export function redactForAudit(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined || value === null) return undefined;
  const json = JSON.parse(
    JSON.stringify(value, (key, inner: unknown) => (key && isRedactedAuditKey(key) ? "[redacted]" : inner)),
  ) as Prisma.InputJsonValue;
  return json;
}

/**
 * Records an audit log entry. Pass a transaction client to make the audit entry
 * part of the same atomic operation as the change it describes.
 */
export async function writeAudit(entry: AuditEntry, client: AuditClient = db): Promise<void> {
  await client.auditLog.create({
    data: {
      actorId: entry.actorId ?? null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      summary: entry.summary.slice(0, 500),
      before: redactForAudit(entry.before),
      after: redactForAudit(entry.after),
      ipHash: entry.ipHash ?? null,
    },
  });
}
