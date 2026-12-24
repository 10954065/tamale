import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/db";
import { CACHE_TAGS, matchTag } from "@/lib/cache-tags";
import { getPublicEdition } from "@/services/public/edition";
import { describeMatch, TEAM_REF_SELECT, toTeamRef } from "@/services/public/mappers";
import type { Loaded, PublicMatch } from "@/services/public/types";

const FIXTURE_SELECT = {
  id: true,
  matchNumber: true,
  round: true,
  knockoutRound: true,
  scheduledAt: true,
  homePlaceholder: true,
  awayPlaceholder: true,
  category: { select: { id: true, code: true, name: true } },
  stage: { select: { name: true, type: true } },
  group: { select: { name: true } },
  venue: { select: { name: true } },
  court: { select: { name: true } },
  homeTeam: { select: TEAM_REF_SELECT },
  awayTeam: { select: TEAM_REF_SELECT },
  match: {
    select: {
      status: true,
      homeScore: true,
      awayScore: true,
      homeHalfScore: true,
      awayHalfScore: true,
      statusNote: true,
      results: {
        where: { status: "APPROVED" as const },
        orderBy: { version: "desc" as const },
        take: 1,
        select: { homeScore: true, awayScore: true, homeHalfTimeScore: true, awayHalfTimeScore: true, decidedBy: true },
      },
    },
  },
} as const;

type FixtureRow = Awaited<ReturnType<typeof loadFixtures>>[number];

async function loadFixtures(where: { editionId?: string; id?: string; matchNumber?: string }) {
  return db.fixture.findMany({
    where: { ...where, isPublished: true, deletedAt: null, edition: { isCurrent: true } },
    orderBy: [{ scheduledAt: "asc" }, { matchNumber: "asc" }],
    select: FIXTURE_SELECT,
  });
}

function toPublicMatch(row: FixtureRow): PublicMatch {
  const described = describeMatch(row.match);
  return {
    id: row.id,
    matchNumber: row.matchNumber,
    category: row.category,
    stage: row.stage,
    groupName: row.group?.name ?? null,
    round: row.round,
    knockoutRound: row.knockoutRound,
    scheduledAt: row.scheduledAt,
    venue: row.venue?.name ?? null,
    court: row.court?.name ?? null,
    home: { team: toTeamRef(row.homeTeam), placeholder: row.homePlaceholder },
    away: { team: toTeamRef(row.awayTeam), placeholder: row.awayPlaceholder },
    statusNote: row.match?.statusNote ?? null,
    ...described,
  };
}

/** Every published fixture of the current edition with its public state (tags "fixtures", "matches"). */
export async function listPublicMatches(): Promise<Loaded<PublicMatch[]>> {
  "use cache";
  cacheTag(CACHE_TAGS.fixtures, CACHE_TAGS.matches);
  try {
    const rows = await loadFixtures({});
    cacheLife("minutes");
    return { ok: true, data: rows.map(toPublicMatch) };
  } catch (error) {
    console.error("[public] fixtures unavailable", error);
    cacheLife("seconds");
    return { ok: false };
  }
}

export interface PublicMatchEvent {
  id: string;
  type: string;
  period: number;
  minute: number;
  second: number;
  side: "home" | "away" | null;
  player: { id: string; name: string } | null;
  assist: { id: string; name: string } | null;
  homeScoreAfter: number | null;
  awayScoreAfter: number | null;
}

export interface PublicMatchDetail extends PublicMatch {
  events: PublicMatchEvent[];
  lineups: { side: "home" | "away"; id: string; name: string; jerseyNumber: number; isStarting: boolean }[];
}

/** Match centre data, by human match number (tag "match:{id}"). */
export async function getPublicMatch(matchNumber: string): Promise<Loaded<PublicMatchDetail | null>> {
  "use cache";
  cacheTag(CACHE_TAGS.matches, CACHE_TAGS.edition);
  try {
    const [[row], edition] = await Promise.all([loadFixtures({ matchNumber }), getPublicEdition()]);
    if (!edition.ok) throw new Error("Edition unavailable");
    // Player names are published only when the organisers publish rosters.
    const namesPublic = edition.data?.publicRosters ?? true;
    if (!row) {
      cacheLife("minutes");
      return { ok: true, data: null };
    }
    cacheTag(matchTag(row.id));
    const match = await db.match.findUnique({
      where: { fixtureId: row.id },
      select: {
        events: {
          where: { voidedAt: null },
          orderBy: [{ period: "asc" }, { minute: "asc" }, { second: "asc" }, { createdAt: "asc" }],
          select: {
            id: true,
            type: true,
            period: true,
            minute: true,
            second: true,
            teamId: true,
            homeScoreAfter: true,
            awayScoreAfter: true,
            participant: { select: { id: true, firstName: true, lastName: true } },
            assist: { select: { id: true, firstName: true, lastName: true } },
          },
        },
        lineups: {
          orderBy: [{ isStarting: "desc" }, { jerseyNumber: "asc" }],
          select: { teamId: true, jerseyNumber: true, isStarting: true, participant: { select: { id: true, firstName: true, lastName: true } } },
        },
      },
    });
    const base = toPublicMatch(row);
    const sideOf = (teamId: string | null): "home" | "away" | null =>
      teamId === base.home.team?.id ? "home" : teamId === base.away.team?.id ? "away" : null;
    const person = (value: { id: string; firstName: string; lastName: string } | null) =>
      value && namesPublic ? { id: value.id, name: `${value.firstName} ${value.lastName}` } : null;

    // Live matches refresh quickly; finished matches can be cached for longer.
    if (base.state === "LIVE" || base.state === "HALF_TIME") cacheLife("seconds");
    else cacheLife("minutes");
    return {
      ok: true,
      data: {
        ...base,
        events: (match?.events ?? []).map((event) => ({
          id: event.id,
          type: event.type,
          period: event.period,
          minute: event.minute,
          second: event.second,
          side: sideOf(event.teamId),
          player: person(event.participant),
          assist: person(event.assist),
          homeScoreAfter: event.homeScoreAfter,
          awayScoreAfter: event.awayScoreAfter,
        })),
        lineups: (namesPublic ? (match?.lineups ?? []) : [])
          .map((entry) => ({
            side: sideOf(entry.teamId),
            id: entry.participant.id,
            name: `${entry.participant.firstName} ${entry.participant.lastName}`,
            jerseyNumber: entry.jerseyNumber,
            isStarting: entry.isStarting,
          }))
          .filter((entry): entry is PublicMatchDetail["lineups"][number] => entry.side !== null),
      },
    };
  } catch (error) {
    console.error("[public] match unavailable", error);
    cacheLife("seconds");
    return { ok: false };
  }
}

export interface PublicStandingsTable {
  stageId: string;
  stageName: string;
  groupName: string | null;
  category: { id: string; code: string; name: string };
  rows: {
    position: number;
    team: NonNullable<ReturnType<typeof toTeamRef>>;
    played: number;
    won: number;
    drawn: number;
    lost: number;
    goalsFor: number;
    goalsAgainst: number;
    goalDifference: number;
    points: number;
  }[];
  advancing: number | null;
}

/** Standings tables for active and completed league/group stages (tag "standings"). */
export async function listPublicStandings(): Promise<Loaded<PublicStandingsTable[]>> {
  "use cache";
  cacheTag(CACHE_TAGS.standings);
  try {
    const stages = await db.competitionStage.findMany({
      where: { edition: { isCurrent: true }, status: { in: ["ACTIVE", "COMPLETED"] }, type: { in: ["GROUP", "LEAGUE"] } },
      orderBy: [{ category: { sortOrder: "asc" } }, { order: "asc" }],
      select: {
        id: true,
        name: true,
        advancing: true,
        category: { select: { id: true, code: true, name: true } },
        groups: { orderBy: { order: "asc" }, select: { id: true, name: true } },
        standings: {
          orderBy: { position: "asc" },
          select: {
            groupId: true,
            position: true,
            played: true,
            won: true,
            drawn: true,
            lost: true,
            goalsFor: true,
            goalsAgainst: true,
            goalDifference: true,
            points: true,
            team: { select: TEAM_REF_SELECT },
          },
        },
      },
    });
    cacheLife("minutes");
    const tables: PublicStandingsTable[] = stages.flatMap((stage) => {
      const groups = stage.groups.length > 0 ? stage.groups : [{ id: null, name: null }];
      return groups.map((group) => ({
        stageId: stage.id,
        stageName: stage.name,
        groupName: group.name,
        category: stage.category,
        advancing: stage.advancing,
        rows: stage.standings
          .filter((row) => row.groupId === group.id)
          .map((row) => ({
            position: row.position,
            team: toTeamRef(row.team)!,
            played: row.played,
            won: row.won,
            drawn: row.drawn,
            lost: row.lost,
            goalsFor: row.goalsFor,
            goalsAgainst: row.goalsAgainst,
            goalDifference: row.goalDifference,
            points: row.points,
          })),
      }));
    });
    return { ok: true, data: tables };
  } catch (error) {
    console.error("[public] standings unavailable", error);
    cacheLife("seconds");
    return { ok: false };
  }
}
