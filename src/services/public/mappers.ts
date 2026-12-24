import type { MatchStatus, ResultDecision } from "@/generated/prisma/enums";
import { fileUrl } from "@/lib/files/urls";
import type { PublicMatchState, PublicTeamRef } from "@/services/public/types";

/** Prisma `select` for the public view of a team. */
export const TEAM_REF_SELECT = {
  id: true,
  name: true,
  shortName: true,
  slug: true,
  logoFileId: true,
} as const;

export function toTeamRef(
  team: { id: string; name: string; shortName: string | null; slug: string; logoFileId: string | null } | null,
): PublicTeamRef | null {
  if (!team) return null;
  return { id: team.id, name: team.name, shortName: team.shortName, slug: team.slug, logoUrl: fileUrl(team.logoFileId) };
}

export function personName(person: { firstName: string; lastName: string }): string {
  return `${person.firstName} ${person.lastName}`.trim();
}

interface MatchStateInput {
  status: MatchStatus;
  homeScore: number;
  awayScore: number;
  homeHalfScore: number | null;
  awayHalfScore: number | null;
  results: { homeScore: number; awayScore: number; homeHalfTimeScore: number | null; awayHalfTimeScore: number | null; decidedBy: ResultDecision }[];
}

/**
 * Public state of a match. Final scores come only from an approved result; live
 * scores are shown while a match is in progress.
 */
export function describeMatch(match: MatchStateInput | null): {
  state: PublicMatchState;
  score: { home: number; away: number } | null;
  halfTime: { home: number; away: number } | null;
  decidedBy: ResultDecision | null;
} {
  const approved = match?.results[0];
  if (approved) {
    return {
      state: "FINAL",
      score: { home: approved.homeScore, away: approved.awayScore },
      halfTime:
        approved.homeHalfTimeScore !== null && approved.awayHalfTimeScore !== null
          ? { home: approved.homeHalfTimeScore, away: approved.awayHalfTimeScore }
          : null,
      decidedBy: approved.decidedBy,
    };
  }
  if (!match) return { state: "SCHEDULED", score: null, halfTime: null, decidedBy: null };

  const live = { home: match.homeScore, away: match.awayScore };
  const halfTime =
    match.homeHalfScore !== null && match.awayHalfScore !== null ? { home: match.homeHalfScore, away: match.awayHalfScore } : null;
  switch (match.status) {
    case "IN_PROGRESS":
      return { state: "LIVE", score: live, halfTime, decidedBy: null };
    case "HALF_TIME":
      return { state: "HALF_TIME", score: live, halfTime, decidedBy: null };
    case "COMPLETED":
    case "UNDER_REVIEW":
      return { state: "AWAITING_RESULT", score: null, halfTime: null, decidedBy: null };
    case "POSTPONED":
      return { state: "POSTPONED", score: null, halfTime: null, decidedBy: null };
    case "CANCELLED":
      return { state: "CANCELLED", score: null, halfTime: null, decidedBy: null };
    default:
      return { state: "SCHEDULED", score: null, halfTime: null, decidedBy: null };
  }
}
