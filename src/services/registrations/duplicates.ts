import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { isLikelyDuplicate, scoreDuplicate, type DuplicateCandidate } from "@/lib/registrations/duplicates";
import type { DbClient } from "@/services/registrations/shared";

const CANDIDATE_LIMIT = 50;

const CANDIDATE_SELECT = {
  id: true,
  normalizedName: true,
  lastName: true,
  dateOfBirth: true,
  idNumber: true,
  phone: true,
  email: true,
  teamId: true,
} satisfies Prisma.ParticipantSelect;

/**
 * Flags earlier participant records in the same edition that look like the same
 * person, for a registration officer to review. Never blocks the submission.
 * Returns the number of new flags.
 */
export async function flagPossibleDuplicates(tx: DbClient, participantId: string): Promise<number> {
  const subject = await tx.participant.findUnique({
    where: { id: participantId },
    select: { ...CANDIDATE_SELECT, editionId: true },
  });
  if (!subject) return 0;

  const matchers: Prisma.ParticipantWhereInput[] = [{ normalizedName: subject.normalizedName }];
  if (subject.idNumber) matchers.push({ idNumber: { equals: subject.idNumber, mode: "insensitive" } });
  if (subject.phone) matchers.push({ phone: subject.phone });
  if (subject.email) matchers.push({ email: { equals: subject.email, mode: "insensitive" } });
  if (subject.dateOfBirth) {
    matchers.push({ dateOfBirth: subject.dateOfBirth, lastName: { equals: subject.lastName, mode: "insensitive" } });
  }

  const candidates = await tx.participant.findMany({
    where: {
      editionId: subject.editionId,
      id: { not: subject.id },
      deletedAt: null,
      registration: { status: { not: "WITHDRAWN" } },
      OR: matchers,
    },
    select: CANDIDATE_SELECT,
    take: CANDIDATE_LIMIT,
  });
  if (candidates.length === 0) return 0;

  const asCandidate = (row: typeof subject | (typeof candidates)[number]): DuplicateCandidate => ({
    normalizedName: row.normalizedName,
    lastName: row.lastName,
    dateOfBirth: row.dateOfBirth,
    idNumber: row.idNumber,
    phone: row.phone,
    email: row.email,
    teamId: row.teamId,
  });

  const matches = candidates
    .map((candidate) => ({ candidate, result: scoreDuplicate(asCandidate(subject), asCandidate(candidate)) }))
    .filter((entry) => isLikelyDuplicate(entry.result));
  if (matches.length === 0) return 0;

  // A pair already flagged the other way round is not flagged twice.
  const reverse = await tx.duplicateFlag.findMany({
    where: { participantId: { in: matches.map((entry) => entry.candidate.id) }, matchedParticipantId: subject.id },
    select: { participantId: true },
  });
  const alreadyFlagged = new Set(reverse.map((flag) => flag.participantId));

  const created = await tx.duplicateFlag.createMany({
    data: matches
      .filter((entry) => !alreadyFlagged.has(entry.candidate.id))
      .map((entry) => ({
        participantId: subject.id,
        matchedParticipantId: entry.candidate.id,
        reasons: entry.result.reasons,
        score: entry.result.score,
      })),
    skipDuplicates: true,
  });
  return created.count;
}
