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

/** Strips values that must never be written into audit history. */
const REDACTED_KEYS = new Set(["passwordHash", "password", "idNumber", "token"]);

export function redactForAudit(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined || value === null) return undefined;
  const json = JSON.parse(
    JSON.stringify(value, (key, inner: unknown) => (REDACTED_KEYS.has(key) ? "[redacted]" : inner)),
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
