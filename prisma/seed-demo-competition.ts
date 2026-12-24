/**
 * DEVELOPMENT-ONLY demo competition: [DEV] teams, squads, a published group stage,
 * approved results with match events, standings and statistics. Runs only from
 * seed-demo.ts when SEED_DEMO_DATA=true.
 */
import type { Prisma } from "../src/generated/prisma/client";
import type { PlayingPosition } from "../src/generated/prisma/enums";
import { roundRobin } from "../src/lib/competition/round-robin";
import { computeStandings, parseTieBreakers, type StandingsResult } from "../src/lib/competition/standings";
import { createRng, simulateMatch, type Rng, type SimEvent, type SimTeam } from "./seed-demo-match";

type Tx = Prisma.TransactionClient;

const DEV = "[DEV]";
const TEAM_BASES = ["Savanna", "Harmattan", "Baobab", "Shea"];
const POSITIONS: PlayingPosition[] = [
  "GOALKEEPER",
  "LEFT_WING",
  "LEFT_BACK",
  "CENTRE_BACK",
  "RIGHT_BACK",
  "RIGHT_WING",
  "PIVOT",
  "GOALKEEPER",
  "CENTRE_BACK",
  "LEFT_WING",
];
const STARTERS = 7;
/** Rounds 1–2 are complete; in round 3 the first match of the first category is live. */
const COMPLETED_ROUNDS = 2;
const LIVE_MINUTE = 41;

interface DemoTeam extends SimTeam {
  name: string;
  jerseys: Map<string, number>;
}

interface DemoCategory {
  id: string;
  code: string;
  gender: "MALE" | "FEMALE" | "MIXED";
}

function normalizedName(...parts: string[]): string {
  return parts.join(" ").toLowerCase().split(/\s+/).filter(Boolean).sort().join(" ");
}

async function createTeam(tx: Tx, editionId: string, category: DemoCategory, index: number): Promise<DemoTeam> {
  const base = TEAM_BASES[index];
  const code = category.code.toLowerCase();
  const short = base.slice(0, 3).toUpperCase();
  const gender = category.gender === "FEMALE" ? "FEMALE" : "MALE";
  const team = await tx.team.create({
    data: {
      editionId,
      categoryId: category.id,
      name: `${DEV} ${base} ${category.code}`,
      slug: `dev-${base.toLowerCase()}-${code}`,
      shortName: `${short}`,
      district: "Demo District",
      institution: `${DEV} Demo Institution`,
      managerName: `${DEV} Demo Manager`,
      managerPhone: "0000000000",
      managerEmail: `manager.${base.toLowerCase()}.${code}@example.org`,
      registration: {
        create: { editionId, reference: `DEV-T-${category.code}-${index + 1}`, kind: "TEAM", status: "APPROVED", submittedAt: new Date() },
      },
    },
  });

  const players: DemoTeam["players"] = [];
  const jerseys = new Map<string, number>();
  for (const [slot, position] of POSITIONS.entries()) {
    const jersey = slot === 0 ? 1 : slot === 7 ? 12 : slot + 1;
    const lastName = `Player ${short}${String(jersey).padStart(2, "0")}`;
    const participant = await tx.participant.create({
      data: {
        editionId,
        type: "PLAYER",
        firstName: "Demo",
        lastName,
        normalizedName: normalizedName("Demo", lastName, category.code),
        gender,
        teamId: team.id,
        player: { create: { jerseyNumber: jersey, position } },
        registration: {
          create: {
            editionId,
            reference: `DEV-P-${category.code}-${short}-${jersey}`,
            kind: "PLAYER",
            status: "APPROVED",
            affiliatedTeamId: team.id,
          },
        },
      },
      select: { id: true },
    });
    players.push({ id: participant.id, position });
    jerseys.set(participant.id, jersey);
  }

  await tx.participant.create({
    data: {
      editionId,
      type: "COACH",
      firstName: "Demo",
      lastName: `Coach ${short}`,
      normalizedName: normalizedName("Demo", "Coach", short, category.code),
      teamId: team.id,
      coach: { create: { role: "HEAD_COACH" } },
      registration: {
        create: { editionId, reference: `DEV-C-${category.code}-${short}`, kind: "COACH", status: "APPROVED", affiliatedTeamId: team.id },
      },
    },
  });

  return { id: team.id, name: team.name, players, jerseys };
}

interface PlayerTally {
  teamId: string;
  appearances: number;
  goals: number;
  sevenMetreGoals: number;
  sevenMetreMisses: number;
  assists: number;
  saves: number;
  yellowCards: number;
  suspensions: number;
  redCards: number;
}

const EMPTY_TALLY: Omit<PlayerTally, "teamId"> = {
  appearances: 0,
  goals: 0,
  sevenMetreGoals: 0,
  sevenMetreMisses: 0,
  assists: 0,
  saves: 0,
  yellowCards: 0,
  suspensions: 0,
  redCards: 0,
};

function tallyEvents(tallies: Map<string, PlayerTally>, events: SimEvent[]): Map<string, PlayerTally> {
  const next = new Map(tallies);
  const bump = (id: string | null, teamId: string | null, field: keyof Omit<PlayerTally, "teamId">) => {
    if (!id || !teamId) return;
    const current = next.get(id) ?? { ...EMPTY_TALLY, teamId };
    next.set(id, { ...current, [field]: current[field] + 1 });
  };
  for (const event of events) {
    if (event.type === "GOAL") bump(event.participantId, event.teamId, "goals");
    if (event.type === "SEVEN_METRE_GOAL") {
      bump(event.participantId, event.teamId, "goals");
      bump(event.participantId, event.teamId, "sevenMetreGoals");
    }
    if (event.type === "SEVEN_METRE_MISS") bump(event.participantId, event.teamId, "sevenMetreMisses");
    if (event.type === "SAVE") bump(event.participantId, event.teamId, "saves");
    if (event.type === "YELLOW_CARD") bump(event.participantId, event.teamId, "yellowCards");
    if (event.type === "TWO_MINUTE_SUSPENSION") bump(event.participantId, event.teamId, "suspensions");
    if (event.type === "RED_CARD") bump(event.participantId, event.teamId, "redCards");
    bump(event.assistParticipantId, event.teamId, "assists");
  }
  return next;
}

async function recordLineups(tx: Tx, matchId: string, teams: DemoTeam[]): Promise<void> {
  await tx.matchLineup.createMany({
    data: teams.flatMap((team) =>
      team.players.map((player, index) => ({
        matchId,
        teamId: team.id,
        participantId: player.id,
        jerseyNumber: team.jerseys.get(player.id) ?? index + 1,
        isStarting: index < STARTERS,
      })),
    ),
  });
}

interface FixturePlan {
  matchNumber: string;
  round: number;
  home: DemoTeam;
  away: DemoTeam;
  scheduledAt: Date;
  courtId: string | null;
}

/** Creates the match record for a fixture: completed with an approved result, live, or nothing yet. */
async function playFixture(tx: Tx, fixtureId: string, plan: FixturePlan, mode: "COMPLETED" | "LIVE", rng: Rng) {
  const sim = simulateMatch(plan.home, plan.away, rng, mode === "LIVE" ? LIVE_MINUTE : 60);
  const match = await tx.match.create({
    data: {
      fixtureId,
      status: mode === "LIVE" ? "IN_PROGRESS" : "COMPLETED",
      homeScore: sim.home,
      awayScore: sim.away,
      homeHalfScore: sim.homeHalf,
      awayHalfScore: sim.awayHalf,
      period: 2,
      startedAt: plan.scheduledAt,
      endedAt: mode === "COMPLETED" ? new Date(plan.scheduledAt.getTime() + 75 * 60_000) : null,
    },
  });
  await recordLineups(tx, match.id, [plan.home, plan.away]);
  await tx.matchEvent.createMany({ data: sim.events.map((event) => ({ ...event, matchId: match.id })) });
  if (mode === "COMPLETED") {
    const isDraw = sim.home === sim.away;
    await tx.matchResult.create({
      data: {
        matchId: match.id,
        homeScore: sim.home,
        awayScore: sim.away,
        homeHalfTimeScore: sim.homeHalf,
        awayHalfTimeScore: sim.awayHalf,
        isDraw,
        winnerTeamId: isDraw ? null : sim.home > sim.away ? plan.home.id : plan.away.id,
        status: "APPROVED",
        approvedAt: new Date(),
        notes: `${DEV} Simulated demo result`,
      },
    });
  }
  return sim;
}

/** Schedule: one round per day from the tournament start, two courts, two-hour slots. */
function planFixtures(teams: DemoTeam[], category: DemoCategory, categoryIndex: number, start: Date, courtIds: string[]): FixturePlan[] {
  return roundRobin(teams).map((pairing, index) => {
    const slot = categoryIndex * 2 + (index % 2);
    const scheduledAt = new Date(start);
    scheduledAt.setUTCDate(scheduledAt.getUTCDate() + pairing.round - 1);
    scheduledAt.setUTCHours(9 + slot * 2, 0, 0, 0);
    return {
      matchNumber: `DEV-${category.code}${String(index + 1).padStart(2, "0")}`,
      round: pairing.round,
      home: pairing.home,
      away: pairing.away,
      scheduledAt,
      courtId: courtIds[index % Math.max(1, courtIds.length)] ?? null,
    };
  });
}

interface CategoryContext {
  editionId: string;
  start: Date;
  venueId: string | null;
  courtIds: string[];
  points: { win: number; draw: number; loss: number };
  tieBreakers: unknown;
}

async function seedCategory(tx: Tx, context: CategoryContext, category: DemoCategory, categoryIndex: number): Promise<void> {
  const { editionId } = context;
  const teams: DemoTeam[] = [];
  for (let index = 0; index < TEAM_BASES.length; index += 1) teams.push(await createTeam(tx, editionId, category, index));

  const stage = await tx.competitionStage.create({
    data: {
      editionId,
      categoryId: category.id,
      name: "Group stage",
      type: "GROUP",
      order: 1,
      advancing: 2,
      status: "ACTIVE",
      groups: { create: { name: "Group A", order: 1, teams: { create: teams.map((team, seed) => ({ teamId: team.id, seed: seed + 1 })) } } },
    },
    include: { groups: true },
  });
  const group = stage.groups[0];

  const rng = createRng(2027 + categoryIndex * 101);
  let tallies = new Map<string, PlayerTally>();
  const results: StandingsResult[] = [];
  const appearances = new Map<string, number>();

  const plans = planFixtures(teams, category, categoryIndex, context.start, context.courtIds);
  // In the first category, the opening match of the next round is shown as live.
  const liveMatchNumber = categoryIndex === 0 ? plans.find((plan) => plan.round === COMPLETED_ROUNDS + 1)?.matchNumber : undefined;
  for (const plan of plans) {
    const fixture = await tx.fixture.create({
      data: {
        editionId,
        categoryId: category.id,
        stageId: stage.id,
        groupId: group.id,
        matchNumber: plan.matchNumber,
        round: plan.round,
        homeTeamId: plan.home.id,
        awayTeamId: plan.away.id,
        scheduledAt: plan.scheduledAt,
        venueId: context.venueId,
        courtId: plan.courtId,
        isPublished: true,
        publishedAt: new Date(),
      },
    });
    const live = plan.matchNumber === liveMatchNumber;
    if (plan.round > COMPLETED_ROUNDS && !live) continue;
    const sim = await playFixture(tx, fixture.id, plan, live ? "LIVE" : "COMPLETED", rng);
    if (live) continue;
    results.push({ homeTeamId: plan.home.id, awayTeamId: plan.away.id, homeScore: sim.home, awayScore: sim.away });
    tallies = tallyEvents(tallies, sim.events);
    for (const team of [plan.home, plan.away]) appearances.set(team.id, (appearances.get(team.id) ?? 0) + 1);
  }

  const standings = computeStandings(teams, results, context.points, parseTieBreakers(context.tieBreakers));
  await tx.standing.createMany({
    data: standings.map((row) => ({
      stageId: stage.id,
      groupId: group.id,
      teamId: row.teamId,
      position: row.position,
      played: row.played,
      won: row.won,
      drawn: row.drawn,
      lost: row.lost,
      goalsFor: row.goalsFor,
      goalsAgainst: row.goalsAgainst,
      goalDifference: row.goalDifference,
      points: row.points,
    })),
  });

  const playerRows = teams.flatMap((team) =>
    team.players.map((player) => ({ ...(tallies.get(player.id) ?? { ...EMPTY_TALLY, teamId: team.id }), participantId: player.id })),
  );
  await tx.playerStatistic.createMany({
    data: playerRows.map((row) => ({ ...row, editionId, categoryId: category.id, appearances: appearances.get(row.teamId) ?? 0 })),
  });
  await tx.teamStatistic.createMany({
    data: standings.map((row) => {
      const discipline = playerRows.filter((player) => player.teamId === row.teamId);
      const sum = (field: "yellowCards" | "suspensions" | "redCards") => discipline.reduce((total, player) => total + player[field], 0);
      return {
        editionId,
        categoryId: category.id,
        teamId: row.teamId,
        played: row.played,
        won: row.won,
        drawn: row.drawn,
        lost: row.lost,
        goalsFor: row.goalsFor,
        goalsAgainst: row.goalsAgainst,
        goalDifference: row.goalDifference,
        points: row.points,
        yellowCards: sum("yellowCards"),
        suspensions: sum("suspensions"),
        redCards: sum("redCards"),
      };
    }),
  });
}

/** Creates the demo competition once; later seed runs leave existing demo data untouched. */
export async function seedDemoCompetition(tx: Tx, editionId: string): Promise<boolean> {
  const existing = await tx.team.count({ where: { editionId, name: { startsWith: DEV } } });
  if (existing > 0) return false;

  const edition = await tx.tournamentEdition.findUniqueOrThrow({
    where: { id: editionId },
    include: {
      settings: true,
      categories: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
      venues: { where: { name: { startsWith: DEV } }, include: { courts: { orderBy: { name: "asc" } } } },
    },
  });
  const venue = edition.venues[0] ?? null;
  const context: CategoryContext = {
    editionId,
    start: edition.startDate ?? new Date(Date.UTC(edition.year, 2, 18)),
    venueId: venue?.id ?? null,
    courtIds: venue?.courts.map((court) => court.id) ?? [],
    points: {
      win: edition.settings?.winPoints ?? 2,
      draw: edition.settings?.drawPoints ?? 1,
      loss: edition.settings?.lossPoints ?? 0,
    },
    tieBreakers: edition.settings?.tieBreakers,
  };
  for (const [index, category] of edition.categories.entries()) await seedCategory(tx, context, category, index);
  return true;
}
