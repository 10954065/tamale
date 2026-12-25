import "server-only";
import type {
  AccreditationStatus,
  OfficialRole,
  ParticipantType,
  PlayingPosition,
  RegistrationStatus,
} from "@/generated/prisma/enums";
import type { CurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { fileUrl } from "@/lib/files/urls";
import { fullName } from "@/lib/format";
import { registrationNeedsAction } from "@/lib/status-labels";
import { getCurrentEdition } from "@/lib/tournament";

export interface RosterCounts {
  players: number;
  staff: number;
  approved: number;
  inReview: number;
  needsAction: number;
}

export interface ManagedTeam {
  id: string;
  name: string;
  slug: string;
  shortName: string | null;
  logoUrl: string | null;
  categoryName: string;
  district: string;
  region: string;
  institution: string | null;
  managerName: string;
  managerEmail: string;
  managerPhone: string;
  altContactName: string | null;
  altContactPhone: string | null;
  registration: {
    reference: string;
    status: RegistrationStatus;
    correctionNotes: string | null;
    rejectionReason: string | null;
  } | null;
  counts: RosterCounts;
}

const IN_REVIEW: RegistrationStatus[] = ["SUBMITTED", "PENDING_TEAM_CONFIRMATION", "PENDING_ADMIN_REVIEW"];

function countRoster(members: { type: ParticipantType; registration: { status: RegistrationStatus } | null }[]): RosterCounts {
  const counts: RosterCounts = { players: 0, staff: 0, approved: 0, inReview: 0, needsAction: 0 };
  for (const member of members) {
    if (member.type === "PLAYER") counts.players += 1;
    else counts.staff += 1;
    const status = member.registration?.status;
    if (status === "APPROVED") counts.approved += 1;
    else if (status && IN_REVIEW.includes(status)) counts.inReview += 1;
    else if (status && registrationNeedsAction(status)) counts.needsAction += 1;
  }
  return counts;
}

/** Teams the signed-in user manages in the current edition (contact details are their own team's). */
export async function listManagedTeams(user: CurrentUser): Promise<ManagedTeam[]> {
  if (user.managedTeamIds.length === 0) return [];
  const edition = await getCurrentEdition();
  if (!edition) return [];
  const teams = await db.team.findMany({
    where: { id: { in: user.managedTeamIds }, editionId: edition.id, deletedAt: null },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      shortName: true,
      logoFileId: true,
      district: true,
      region: true,
      institution: true,
      managerName: true,
      managerEmail: true,
      managerPhone: true,
      altContactName: true,
      altContactPhone: true,
      category: { select: { name: true } },
      registration: { select: { reference: true, status: true, correctionNotes: true, rejectionReason: true } },
      participants: { where: { deletedAt: null }, select: { type: true, registration: { select: { status: true } } } },
    },
  });
  return teams.map((team) => ({
    id: team.id,
    name: team.name,
    slug: team.slug,
    shortName: team.shortName,
    logoUrl: fileUrl(team.logoFileId),
    categoryName: team.category.name,
    district: team.district,
    region: team.region,
    institution: team.institution,
    managerName: team.managerName,
    managerEmail: team.managerEmail,
    managerPhone: team.managerPhone,
    altContactName: team.altContactName,
    altContactPhone: team.altContactPhone,
    registration: team.registration
      ? {
          reference: team.registration.reference,
          status: team.registration.status,
          correctionNotes: team.registration.status === "REQUIRES_CORRECTION" ? team.registration.correctionNotes : null,
          rejectionReason: team.registration.status === "REJECTED" ? team.registration.rejectionReason : null,
        }
      : null,
    counts: countRoster(team.participants),
  }));
}

export interface RosterMember {
  id: string;
  type: ParticipantType;
  name: string;
  jerseyNumber: number | null;
  position: PlayingPosition | null;
  role: OfficialRole | null;
  photoUrl: string | null;
  registration: { id: string; reference: string; status: RegistrationStatus } | null;
  accreditation: { number: string; status: AccreditationStatus } | null;
}

/**
 * Roster of a team the user manages. Returns null for any other team, so callers
 * cannot be used to read another team's members.
 */
export async function getManagedRoster(user: CurrentUser, teamId: string): Promise<RosterMember[] | null> {
  if (!user.managedTeamIds.includes(teamId)) return null;
  const members = await db.participant.findMany({
    where: { teamId, deletedAt: null },
    orderBy: [{ type: "asc" }, { lastName: "asc" }, { firstName: "asc" }],
    select: {
      id: true,
      type: true,
      firstName: true,
      lastName: true,
      otherNames: true,
      officialRole: true,
      photoFileId: true,
      player: { select: { jerseyNumber: true, position: true } },
      coach: { select: { role: true } },
      registration: { select: { id: true, reference: true, status: true } },
      accreditations: {
        where: { currentForParticipantId: { not: null } },
        select: { number: true, status: true },
        take: 1,
      },
    },
  });
  return members
    .map((member) => ({
      id: member.id,
      type: member.type,
      name: fullName(member),
      jerseyNumber: member.player?.jerseyNumber ?? null,
      position: member.player?.position ?? null,
      role: member.coach?.role ?? member.officialRole,
      photoUrl: fileUrl(member.photoFileId),
      registration: member.registration,
      accreditation: member.accreditations[0] ?? null,
    }))
    .toSorted((a, b) => {
      if (a.type !== b.type) return a.type === "PLAYER" ? -1 : b.type === "PLAYER" ? 1 : 0;
      return (a.jerseyNumber ?? 999) - (b.jerseyNumber ?? 999);
    });
}
