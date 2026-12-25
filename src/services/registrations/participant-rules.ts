import "server-only";
import type { CategoryGender, DocumentType, OfficialRole, ParticipantType, RegistrationKind } from "@/generated/prisma/enums";
import { AppError, fieldError } from "@/lib/actions";
import { db } from "@/lib/db";
import { ageProblem, effectiveAgeLimits, genderAllowed, jerseyTaken } from "@/lib/registrations/eligibility";
import {
  isTeamBenchRole,
  type CoachRegistrationInput,
  type OfficialRegistrationInput,
  type PlayerRegistrationInput,
} from "@/lib/registrations/schemas";
import { ACTIVE_STATUS_FILTER, type DbClient, type RegistrationRules } from "@/services/registrations/shared";

export type ParticipantInput =
  | { kind: "PLAYER"; data: PlayerRegistrationInput }
  | { kind: "COACH"; data: CoachRegistrationInput }
  | { kind: "OFFICIAL"; data: OfficialRegistrationInput };

export type ParticipantFormKind = ParticipantInput["kind"];

const OFFICIAL_TYPE: Partial<Record<OfficialRole, ParticipantType>> = {
  TEAM_MANAGER: "TEAM_OFFICIAL",
  PHYSIOTHERAPIST: "TEAM_OFFICIAL",
  TEAM_DOCTOR: "TEAM_OFFICIAL",
  REFEREE: "REFEREE",
  TECHNICAL_DELEGATE: "TECHNICAL_OFFICIAL",
  MEDIA_REPRESENTATIVE: "MEDIA",
  TOURNAMENT_STAFF: "STAFF",
  VIP: "VIP",
  ORGANISING_COMMITTEE: "ORGANISING_COMMITTEE",
};

export interface ParticipantShape {
  kind: RegistrationKind;
  type: ParticipantType;
  officialRole: OfficialRole | null;
  /** Only players, coaches and team bench officials belong to a team. */
  teamId: string | null;
  supportingDocumentType: DocumentType | null;
}

/** Participant type, role, team and supporting-document type implied by a submitted form. */
export function participantShape(input: ParticipantInput): ParticipantShape {
  switch (input.kind) {
    case "PLAYER":
      return { kind: "PLAYER", type: "PLAYER", officialRole: null, teamId: input.data.teamId, supportingDocumentType: null };
    case "COACH":
      return {
        kind: "COACH",
        type: "COACH",
        officialRole: input.data.coachRole,
        teamId: input.data.teamId,
        supportingDocumentType: "QUALIFICATION_CERTIFICATE",
      };
    case "OFFICIAL": {
      const role = input.data.officialRole;
      const documentType: DocumentType =
        role === "MEDIA_REPRESENTATIVE"
          ? "PRESS_CREDENTIAL"
          : role === "REFEREE" || role === "TEAM_DOCTOR" || role === "PHYSIOTHERAPIST"
            ? "QUALIFICATION_CERTIFICATE"
            : "AFFILIATION_LETTER";
      return {
        kind: "OFFICIAL",
        type: OFFICIAL_TYPE[role] ?? "STAFF",
        officialRole: role,
        teamId: isTeamBenchRole(role) ? input.data.teamId : null,
        supportingDocumentType: documentType,
      };
    }
  }
}

export interface TeamForRegistration {
  id: string;
  name: string;
  managerIds: string[];
  category: { id: string; name: string; gender: CategoryGender; minAge: number | null; maxAge: number | null };
}

/** The team a participant applies to join: it must be in this edition and approved. */
export async function resolveApprovedTeam(editionId: string, teamId: string): Promise<TeamForRegistration> {
  const team = await db.team.findFirst({
    where: { id: teamId, editionId, deletedAt: null },
    select: {
      id: true,
      name: true,
      registration: { select: { status: true } },
      managers: { select: { userId: true } },
      category: { select: { id: true, name: true, gender: true, minAge: true, maxAge: true } },
    },
  });
  if (!team || team.registration?.status !== "APPROVED") throw fieldError("teamId", "Choose an approved team from the list.");
  return { id: team.id, name: team.name, managerIds: team.managers.map((manager) => manager.userId), category: team.category };
}

const GENDER_WORD: Record<CategoryGender, string> = { MALE: "men", FEMALE: "women", MIXED: "all players" };

/** Age and category checks for a player (no database access). */
export function assertPlayerEligible(
  data: PlayerRegistrationInput,
  team: TeamForRegistration,
  rules: RegistrationRules,
  tournamentStart: Date | null,
): void {
  if (data.gender && !genderAllowed(team.category.gender, data.gender)) {
    throw fieldError("gender", `${team.category.name} is for ${GENDER_WORD[team.category.gender]}.`);
  }
  if (data.dateOfBirth) {
    const limits = effectiveAgeLimits(
      { min: team.category.minAge, max: team.category.maxAge },
      { min: rules.minPlayerAge, max: rules.maxPlayerAge },
    );
    const problem = ageProblem(data.dateOfBirth, tournamentStart ?? new Date(), limits);
    if (problem) throw fieldError("dateOfBirth", problem);
  }
}

/** Roster limits, jersey numbers and the single head coach, checked inside the submission transaction. */
export async function assertRosterPlace(
  tx: DbClient,
  input: ParticipantInput,
  shape: ParticipantShape,
  team: TeamForRegistration,
  rules: RegistrationRules,
  selfId?: string,
): Promise<void> {
  const activeMember = { teamId: team.id, deletedAt: null, id: selfId ? { not: selfId } : undefined, registration: { status: ACTIVE_STATUS_FILTER } };

  if (input.kind === "PLAYER") {
    const players = await tx.player.findMany({ where: { participant: activeMember }, select: { participantId: true, jerseyNumber: true } });
    if (players.length >= rules.maxPlayersPerTeam) {
      throw new AppError(`${team.name} already has the maximum of ${rules.maxPlayersPerTeam} players registered.`, "CONFLICT");
    }
    if (jerseyTaken(input.data.jerseyNumber, players, selfId)) {
      throw fieldError("jerseyNumber", `Number ${input.data.jerseyNumber} is already taken in ${team.name}. Choose another number.`);
    }
    return;
  }

  const staff = await tx.participant.count({ where: { ...activeMember, type: { in: ["COACH", "TEAM_OFFICIAL"] } } });
  if (staff >= rules.maxOfficialsPerTeam) {
    throw new AppError(`${team.name} already has the maximum of ${rules.maxOfficialsPerTeam} coaches and team officials registered.`, "CONFLICT");
  }
  if (shape.officialRole === "HEAD_COACH") {
    const headCoaches = await tx.coach.count({ where: { role: "HEAD_COACH", participant: activeMember } });
    if (headCoaches > 0) throw fieldError("coachRole", `${team.name} already has a head coach registered.`);
  }
}

/**
 * A person may hold one active application of their own per edition. Called once before
 * files are stored (to fail fast) and again inside the submission transaction, where the
 * serializable isolation stops two concurrent submissions from both passing.
 */
export async function assertNoOtherSelfRegistration(client: DbClient, editionId: string, userId: string): Promise<void> {
  const existing = await client.participant.count({
    where: { editionId, userId, deletedAt: null, registration: { status: ACTIVE_STATUS_FILTER } },
  });
  if (existing > 0) {
    throw new AppError("You already have an active registration for this tournament. You can follow it in the portal.", "CONFLICT");
  }
}
