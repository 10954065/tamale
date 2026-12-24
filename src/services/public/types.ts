/**
 * Public data transfer objects. Only fields that are safe to publish appear here:
 * never identification numbers, phone numbers, emergency contacts, email
 * addresses, dates of birth or documents.
 */
import type { KnockoutRound, PlayingPosition, ResultDecision, SponsorTier, StageType } from "@/generated/prisma/enums";

/** Cached reads report failure explicitly instead of pretending there is no data. */
export type Loaded<T> = { ok: true; data: T } | { ok: false };

export interface PublicCategory {
  id: string;
  code: string;
  name: string;
}

export interface PublicTeamRef {
  id: string;
  name: string;
  shortName: string | null;
  slug: string;
  logoUrl: string | null;
}

export type PublicMatchState = "SCHEDULED" | "LIVE" | "HALF_TIME" | "FINAL" | "AWAITING_RESULT" | "POSTPONED" | "CANCELLED";

export interface PublicSide {
  team: PublicTeamRef | null;
  /** Shown when the team is not yet known, e.g. "Winner SF1". */
  placeholder: string | null;
}

export interface PublicMatch {
  id: string;
  matchNumber: string;
  category: PublicCategory;
  stage: { name: string; type: StageType };
  groupName: string | null;
  round: number;
  knockoutRound: KnockoutRound | null;
  scheduledAt: Date | null;
  venue: string | null;
  court: string | null;
  home: PublicSide;
  away: PublicSide;
  state: PublicMatchState;
  score: { home: number; away: number } | null;
  halfTime: { home: number; away: number } | null;
  decidedBy: ResultDecision | null;
  statusNote: string | null;
}

export interface PublicPlayer {
  id: string;
  name: string;
  jerseyNumber: number | null;
  position: PlayingPosition | null;
  photoUrl: string | null;
  team: PublicTeamRef | null;
  category: PublicCategory | null;
}

export interface PublicStaffMember {
  id: string;
  name: string;
  role: string;
}

export interface PublicSponsor {
  id: string;
  name: string;
  tier: SponsorTier;
  logoUrl: string | null;
  website: string | null;
  description: string | null;
  areas: string[];
}
