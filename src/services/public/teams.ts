import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/db";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { fileUrl } from "@/lib/files/urls";
import { participantRoleLabel } from "@/lib/registrations/choices";
import { getPublicEdition } from "@/services/public/edition";
import { personName, TEAM_REF_SELECT, toTeamRef } from "@/services/public/mappers";
import type { Loaded, PublicCategory, PublicPlayer, PublicStaffMember, PublicTeamRef } from "@/services/public/types";

const APPROVED_TEAM = { deletedAt: null, edition: { isCurrent: true }, registration: { status: "APPROVED" as const } };
const APPROVED_PARTICIPANT = { deletedAt: null, registration: { status: "APPROVED" as const }, team: APPROVED_TEAM };

export interface PublicTeamSummary extends PublicTeamRef {
  district: string;
  region: string;
  institution: string | null;
  category: PublicCategory;
  playerCount: number;
}

/** Approved teams of the current edition (tag "teams"). */
export async function listPublicTeams(): Promise<Loaded<PublicTeamSummary[]>> {
  "use cache";
  cacheTag(CACHE_TAGS.teams);
  try {
    const teams = await db.team.findMany({
      where: APPROVED_TEAM,
      orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
      select: {
        ...TEAM_REF_SELECT,
        district: true,
        region: true,
        institution: true,
        category: { select: { id: true, code: true, name: true } },
        _count: { select: { participants: { where: { type: "PLAYER", deletedAt: null, registration: { status: "APPROVED" } } } } },
      },
    });
    cacheLife("hours");
    return {
      ok: true,
      data: teams.map((team) => ({
        ...toTeamRef(team)!,
        district: team.district,
        region: team.region,
        institution: team.institution,
        category: team.category,
        playerCount: team._count.participants,
      })),
    };
  } catch (error) {
    console.error("[public] teams unavailable", error);
    cacheLife("seconds");
    return { ok: false };
  }
}

export interface PublicTeamDetail extends PublicTeamSummary {
  rosterPublic: boolean;
  players: PublicPlayer[];
  staff: PublicStaffMember[];
  record: { played: number; won: number; drawn: number; lost: number; goalsFor: number; goalsAgainst: number; points: number } | null;
}

function photoFor(
  participant: { photoFileId: string | null; mediaConsent: boolean },
  showPhotos: boolean,
): string | null {
  return showPhotos && participant.mediaConsent ? fileUrl(participant.photoFileId) : null;
}

/** Team profile with roster and staff, respecting the public roster setting (tag "teams"). */
export async function getPublicTeam(slug: string): Promise<Loaded<PublicTeamDetail | null>> {
  "use cache";
  cacheTag(CACHE_TAGS.teams, CACHE_TAGS.participants, CACHE_TAGS.statistics);
  try {
    const edition = await getPublicEdition();
    if (!edition.ok) throw new Error("Edition unavailable");
    const settings = edition.data;
    const team = await db.team.findFirst({
      where: { ...APPROVED_TEAM, slug },
      select: {
        ...TEAM_REF_SELECT,
        district: true,
        region: true,
        institution: true,
        category: { select: { id: true, code: true, name: true } },
        teamStatistics: { take: 1, select: { played: true, won: true, drawn: true, lost: true, goalsFor: true, goalsAgainst: true, points: true } },
        participants: {
          where: { deletedAt: null, registration: { status: "APPROVED" } },
          orderBy: [{ lastName: "asc" }],
          select: {
            id: true,
            type: true,
            firstName: true,
            lastName: true,
            officialRole: true,
            photoFileId: true,
            mediaConsent: true,
            player: { select: { jerseyNumber: true, position: true } },
            coach: { select: { role: true } },
          },
        },
      },
    });
    cacheLife("hours");
    if (!team) return { ok: true, data: null };

    const rosterPublic = settings?.publicRosters ?? true;
    const showPhotos = settings?.showPlayerPhotosPublicly ?? false;
    const ref = toTeamRef(team)!;
    const players = rosterPublic
      ? team.participants
          .filter((person) => person.type === "PLAYER")
          .map((person) => ({
            id: person.id,
            name: personName(person),
            jerseyNumber: person.player?.jerseyNumber ?? null,
            position: person.player?.position ?? null,
            photoUrl: photoFor(person, showPhotos),
            team: ref,
            category: team.category,
          }))
          .sort((a, b) => (a.jerseyNumber ?? 999) - (b.jerseyNumber ?? 999))
      : [];
    const staff = team.participants
      .filter((person) => person.type === "COACH" || person.type === "TEAM_OFFICIAL")
      .map((person) => ({
        id: person.id,
        name: personName(person),
        role: participantRoleLabel(person.coach?.role ?? person.officialRole ?? person.type),
      }));
    return {
      ok: true,
      data: {
        ...ref,
        district: team.district,
        region: team.region,
        institution: team.institution,
        category: team.category,
        playerCount: team.participants.filter((person) => person.type === "PLAYER").length,
        rosterPublic,
        players,
        staff: rosterPublic ? staff : [],
        record: team.teamStatistics[0] ?? null,
      },
    };
  } catch (error) {
    console.error("[public] team unavailable", error);
    cacheLife("seconds");
    return { ok: false };
  }
}

export type PlayerDirectory = { rosterPublic: false } | { rosterPublic: true; players: PublicPlayer[] };

/** All approved players, when the organisers publish rosters (tag "participants"). */
export async function listPublicPlayers(): Promise<Loaded<PlayerDirectory>> {
  "use cache";
  cacheTag(CACHE_TAGS.participants, CACHE_TAGS.teams);
  try {
    const edition = await getPublicEdition();
    if (!edition.ok) throw new Error("Edition unavailable");
    if (edition.data && !edition.data.publicRosters) {
      cacheLife("hours");
      return { ok: true, data: { rosterPublic: false } };
    }
    const showPhotos = edition.data?.showPlayerPhotosPublicly ?? false;
    const rows = await db.participant.findMany({
      where: { ...APPROVED_PARTICIPANT, type: "PLAYER" },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      select: {
        id: true,
        firstName: true,
        lastName: true,
        photoFileId: true,
        mediaConsent: true,
        player: { select: { jerseyNumber: true, position: true } },
        team: { select: { ...TEAM_REF_SELECT, category: { select: { id: true, code: true, name: true } } } },
      },
    });
    cacheLife("hours");
    return {
      ok: true,
      data: {
        rosterPublic: true,
        players: rows.map((row) => ({
          id: row.id,
          name: personName(row),
          jerseyNumber: row.player?.jerseyNumber ?? null,
          position: row.player?.position ?? null,
          photoUrl: photoFor(row, showPhotos),
          team: toTeamRef(row.team),
          category: row.team?.category ?? null,
        })),
      },
    };
  } catch (error) {
    console.error("[public] players unavailable", error);
    cacheLife("seconds");
    return { ok: false };
  }
}

export interface PlayerStatLine {
  player: { id: string; name: string };
  team: PublicTeamRef;
  category: PublicCategory;
  appearances: number;
  goals: number;
  sevenMetreGoals: number;
  assists: number;
  saves: number;
  yellowCards: number;
  suspensions: number;
  redCards: number;
}

/** Player statistics derived from approved results (tag "statistics"). */
export async function listPlayerStatistics(): Promise<Loaded<PlayerStatLine[]>> {
  "use cache";
  cacheTag(CACHE_TAGS.statistics, CACHE_TAGS.edition);
  try {
    const edition = await getPublicEdition();
    if (!edition.ok) throw new Error("Edition unavailable");
    if (edition.data && !edition.data.publicRosters) {
      cacheLife("hours");
      return { ok: true, data: [] };
    }
    const rows = await db.playerStatistic.findMany({
      where: { edition: { isCurrent: true }, participant: APPROVED_PARTICIPANT },
      orderBy: [{ goals: "desc" }],
      select: {
        appearances: true,
        goals: true,
        sevenMetreGoals: true,
        assists: true,
        saves: true,
        yellowCards: true,
        suspensions: true,
        redCards: true,
        participant: { select: { id: true, firstName: true, lastName: true } },
        team: { select: TEAM_REF_SELECT },
        category: { select: { id: true, code: true, name: true } },
      },
    });
    cacheLife("minutes");
    return {
      ok: true,
      data: rows.map(({ participant, team, ...line }) => ({
        ...line,
        player: { id: participant.id, name: personName(participant) },
        team: toTeamRef(team)!,
      })),
    };
  } catch (error) {
    console.error("[public] player statistics unavailable", error);
    cacheLife("seconds");
    return { ok: false };
  }
}

export interface TeamStatLine {
  team: PublicTeamRef;
  category: PublicCategory;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  yellowCards: number;
  suspensions: number;
  redCards: number;
}

export async function listTeamStatistics(): Promise<Loaded<TeamStatLine[]>> {
  "use cache";
  cacheTag(CACHE_TAGS.statistics);
  try {
    const rows = await db.teamStatistic.findMany({
      where: { edition: { isCurrent: true }, team: APPROVED_TEAM },
      orderBy: [{ goalsFor: "desc" }],
      select: {
        played: true,
        won: true,
        drawn: true,
        lost: true,
        goalsFor: true,
        goalsAgainst: true,
        goalDifference: true,
        yellowCards: true,
        suspensions: true,
        redCards: true,
        team: { select: TEAM_REF_SELECT },
        category: { select: { id: true, code: true, name: true } },
      },
    });
    cacheLife("minutes");
    return { ok: true, data: rows.map(({ team, ...line }) => ({ ...line, team: toTeamRef(team)! })) };
  } catch (error) {
    console.error("[public] team statistics unavailable", error);
    cacheLife("seconds");
    return { ok: false };
  }
}
