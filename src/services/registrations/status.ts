import "server-only";
import type { RegistrationKind, RegistrationStatus } from "@/generated/prisma/enums";
import { db } from "@/lib/db";

/** What the public status lookup may reveal: no names, contact details or staff notes. */
export interface RegistrationStatusSummary {
  reference: string;
  kind: RegistrationKind;
  status: RegistrationStatus;
  /** ISO timestamps, so the summary can be returned from a server action as-is. */
  submittedAt: string | null;
  updatedAt: string;
}

function sameEmail(candidate: string | null | undefined, email: string): boolean {
  return typeof candidate === "string" && candidate.trim().toLowerCase() === email;
}

/**
 * Public status lookup by reference and email. A registration is returned only when the
 * email is one given on it (team manager, participant, or the account that submitted it).
 * Every other case returns null, so the lookup cannot confirm which references exist.
 * `email` must already be trimmed and lower-cased (statusLookupSchema does this).
 */
export async function lookupRegistrationStatus(reference: string, email: string): Promise<RegistrationStatusSummary | null> {
  const registration = await db.registration.findUnique({
    where: { reference },
    select: {
      reference: true,
      kind: true,
      status: true,
      submittedAt: true,
      updatedAt: true,
      team: { select: { managerEmail: true, deletedAt: true } },
      participant: { select: { email: true, deletedAt: true } },
      submittedBy: { select: { email: true } },
    },
  });
  if (!registration) return null;
  if (registration.team?.deletedAt || registration.participant?.deletedAt) return null;

  const emails = [registration.team?.managerEmail, registration.participant?.email, registration.submittedBy?.email];
  if (!emails.some((candidate) => sameEmail(candidate, email))) return null;

  return {
    reference: registration.reference,
    kind: registration.kind,
    status: registration.status,
    submittedAt: registration.submittedAt?.toISOString() ?? null,
    updatedAt: registration.updatedAt.toISOString(),
  };
}
