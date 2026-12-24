/**
 * DEVELOPMENT-ONLY match simulator used by the demo seed. Deterministic for a given
 * seed so that re-seeding produces the same demo data. Never used for real matches.
 */
import type { MatchEventType, PlayingPosition } from "../src/generated/prisma/enums";

export type Rng = () => number;

/** Small deterministic PRNG (mulberry32). */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const int = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
const pick = <T>(rng: Rng, items: readonly T[]): T => items[Math.floor(rng() * items.length)];

export interface SimPlayer {
  id: string;
  position: PlayingPosition;
}

export interface SimTeam {
  id: string;
  players: SimPlayer[];
}

export interface SimEvent {
  type: MatchEventType;
  teamId: string | null;
  participantId: string | null;
  assistParticipantId: string | null;
  period: number;
  minute: number;
  second: number;
  homeScoreAfter: number | null;
  awayScoreAfter: number | null;
}

export interface SimulatedMatch {
  events: SimEvent[];
  home: number;
  away: number;
  homeHalf: number;
  awayHalf: number;
}

const HALF_MINUTES = 30;
const FULL_MINUTES = 60;

function blank(type: MatchEventType, teamId: string | null, participantId: string | null, rng: Rng): SimEvent {
  const minute = int(rng, 0, FULL_MINUTES - 1);
  // Seconds start at 1 so that period markers (at :00) always sort first.
  const second = int(rng, 1, 59);
  return {
    type,
    teamId,
    participantId,
    assistParticipantId: null,
    period: minute < HALF_MINUTES ? 1 : 2,
    minute,
    second,
    homeScoreAfter: null,
    awayScoreAfter: null,
  };
}

/** A few players score most goals, as in real squads. */
function scorer(rng: Rng, players: SimPlayer[]): SimPlayer {
  return players[Math.floor(Math.pow(rng(), 1.7) * players.length)];
}

function goalEvents(team: SimTeam, field: SimPlayer[], goals: number, rng: Rng): SimEvent[] {
  return Array.from({ length: goals }, () => {
    const shooter = scorer(rng, field);
    const fromSevenMetres = rng() < 0.15;
    const goal = blank(fromSevenMetres ? "SEVEN_METRE_GOAL" : "GOAL", team.id, shooter.id, rng);
    const assist = !fromSevenMetres && rng() < 0.45 ? pick(rng, field.filter((player) => player.id !== shooter.id)) : null;
    return { ...goal, assistParticipantId: assist?.id ?? null };
  });
}

function repeat(count: number, make: () => SimEvent): SimEvent[] {
  return Array.from({ length: count }, make);
}

function teamEvents(team: SimTeam, goals: number, rng: Rng): SimEvent[] {
  const field = team.players.filter((player) => player.position !== "GOALKEEPER");
  const keeper = team.players.find((player) => player.position === "GOALKEEPER") ?? team.players[0];
  return [
    ...goalEvents(team, field, goals, rng),
    ...repeat(int(rng, 6, 13), () => blank("SAVE", team.id, keeper.id, rng)),
    ...repeat(int(rng, 0, 2), () => blank("SEVEN_METRE_MISS", team.id, pick(rng, field).id, rng)),
    ...repeat(int(rng, 0, 3), () => blank("YELLOW_CARD", team.id, pick(rng, field).id, rng)),
    ...repeat(int(rng, 0, 3), () => blank("TWO_MINUTE_SUSPENSION", team.id, pick(rng, field).id, rng)),
    ...repeat(rng() < 0.08 ? 1 : 0, () => blank("RED_CARD", team.id, pick(rng, field).id, rng)),
    ...repeat(int(rng, 0, 2), () => blank("TIMEOUT", team.id, null, rng)),
  ];
}

function marker(type: "PERIOD_START" | "PERIOD_END", period: number, minute: number, score: [number, number] | null): SimEvent {
  return {
    type,
    teamId: null,
    participantId: null,
    assistParticipantId: null,
    period,
    minute,
    second: 0,
    homeScoreAfter: score?.[0] ?? null,
    awayScoreAfter: score?.[1] ?? null,
  };
}

/**
 * Simulates a match between two demo squads. With `untilMinute` below 60 the match is
 * cut off part-way, as for a match still in progress.
 */
export function simulateMatch(home: SimTeam, away: SimTeam, rng: Rng, untilMinute = FULL_MINUTES): SimulatedMatch {
  const raw = [...teamEvents(home, int(rng, 17, 31), rng), ...teamEvents(away, int(rng, 15, 29), rng)]
    .filter((event) => event.minute < untilMinute)
    .toSorted((a, b) => a.minute - b.minute || a.second - b.second);

  let homeScore = 0;
  let awayScore = 0;
  let halfTime: [number, number] | null = null;
  const events: SimEvent[] = [marker("PERIOD_START", 1, 0, null)];
  const closeFirstHalf = () => {
    halfTime = [homeScore, awayScore];
    events.push(marker("PERIOD_END", 1, HALF_MINUTES, halfTime), marker("PERIOD_START", 2, HALF_MINUTES, null));
  };

  for (const event of raw) {
    if (event.period === 2 && !halfTime) closeFirstHalf();
    const isGoal = event.type === "GOAL" || event.type === "SEVEN_METRE_GOAL";
    if (isGoal && event.teamId === home.id) homeScore += 1;
    if (isGoal && event.teamId === away.id) awayScore += 1;
    events.push(isGoal ? { ...event, homeScoreAfter: homeScore, awayScoreAfter: awayScore } : event);
  }
  if (untilMinute >= HALF_MINUTES && !halfTime) closeFirstHalf();
  if (untilMinute >= FULL_MINUTES) events.push(marker("PERIOD_END", 2, FULL_MINUTES, [homeScore, awayScore]));

  const [homeHalf, awayHalf] = halfTime ?? [homeScore, awayScore];
  return { events, home: homeScore, away: awayScore, homeHalf, awayHalf };
}
