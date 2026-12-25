import "server-only";
import type { RegistrationKind, RegistrationStatus } from "@/generated/prisma/enums";
import type { CurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { fullName } from "@/lib/format";
import { REFERENCE_PATTERN } from "@/lib/registrations/reference";

export interface SubmissionSummary {
  registrationId: string;
  reference: string;
  kind: RegistrationKind;
  status: RegistrationStatus;
  subject: string;
  teamName: string | null;
  teamId: string | null;
}

/**
 * The confirmation shown after submitting. Only the person who submitted the
 * registration (or whose record it is) gets the details; anyone else gets null, so a
 * guessed reference reveals nothing.
 */
export async function getSubmissionSummary(user: CurrentUser, reference: string): Promise<SubmissionSummary | null> {
  if (!REFERENCE_PATTERN.test(reference)) return null;
  const registration = await db.registration.findFirst({
    where: { reference, OR: [{ submittedById: user.id }, { participant: { userId: user.id } }] },
    select: {
      id: true,
      reference: true,
      kind: true,
      status: true,
      team: { select: { id: true, name: true } },
      affiliatedTeam: { select: { name: true } },
      participant: { select: { firstName: true, lastName: true, otherNames: true } },
    },
  });
  if (!registration) return null;
  return {
    registrationId: registration.id,
    reference: registration.reference,
    kind: registration.kind,
    status: registration.status,
    subject: registration.team?.name ?? (registration.participant ? fullName(registration.participant) : registration.reference),
    teamName: registration.team ? null : (registration.affiliatedTeam?.name ?? null),
    teamId: registration.team?.id ?? null,
  };
}
