/**
 * Standings engine. Pure and deterministic: given teams, approved results, the
 * points rule and an ordered list of tie-breakers (all configurable per edition),
 * it returns the ordered table. Head-to-head criteria are evaluated as a mini-league
 * among the teams that are still tied at that point.
 */
export const TIE_BREAKERS = [
  "POINTS",
  "HEAD_TO_HEAD_POINTS",
  "HEAD_TO_HEAD_GOAL_DIFFERENCE",
  "HEAD_TO_HEAD_GOALS_FOR",
  "GOAL_DIFFERENCE",
  "GOALS_FOR",
  "WINS",
  "NAME",
] as const;

export type TieBreaker = (typeof TIE_BREAKERS)[number];

export const TIE_BREAKER_LABELS: Record<TieBreaker, string> = {
  POINTS: "Points",
  HEAD_TO_HEAD_POINTS: "Head-to-head points",
  HEAD_TO_HEAD_GOAL_DIFFERENCE: "Head-to-head goal difference",
  HEAD_TO_HEAD_GOALS_FOR: "Head-to-head goals scored",
  GOAL_DIFFERENCE: "Goal difference",
  GOALS_FOR: "Goals scored",
  WINS: "Number of wins",
  NAME: "Team name (alphabetical)",
};

export const DEFAULT_TIE_BREAKERS: TieBreaker[] = [
  "POINTS",
  "HEAD_TO_HEAD_POINTS",
  "HEAD_TO_HEAD_GOAL_DIFFERENCE",
  "HEAD_TO_HEAD_GOALS_FOR",
  "GOAL_DIFFERENCE",
  "GOALS_FOR",
  "NAME",
];

export interface StandingsTeam {
  id: string;
  name: string;
}

export interface StandingsResult {
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
}

export interface PointsRule {
  win: number;
  draw: number;
  loss: number;
}

export interface StandingRow {
  teamId: string;
  name: string;
  position: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
}

type Totals = Omit<StandingRow, "position">;

export function parseTieBreakers(value: unknown): TieBreaker[] {
  if (!Array.isArray(value)) return DEFAULT_TIE_BREAKERS;
  const parsed = value.filter((item): item is TieBreaker => (TIE_BREAKERS as readonly unknown[]).includes(item));
  const unique = [...new Set(parsed)];
  return unique.length > 0 ? unique : DEFAULT_TIE_BREAKERS;
}

function emptyTotals(team: StandingsTeam): Totals {
  return { teamId: team.id, name: team.name, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, goalDifference: 0, points: 0 };
}

function addResult(row: Totals, scored: number, conceded: number, outcome: number, rule: PointsRule): Totals {
  return {
    ...row,
    played: row.played + 1,
    won: row.won + (outcome > 0 ? 1 : 0),
    drawn: row.drawn + (outcome === 0 ? 1 : 0),
    lost: row.lost + (outcome < 0 ? 1 : 0),
    goalsFor: row.goalsFor + scored,
    goalsAgainst: row.goalsAgainst + conceded,
    goalDifference: row.goalDifference + scored - conceded,
    points: row.points + (outcome > 0 ? rule.win : outcome === 0 ? rule.draw : rule.loss),
  };
}

/** Aggregates results into per-team totals, counting only matches between the given teams. */
function tally(teams: readonly StandingsTeam[], results: readonly StandingsResult[], rule: PointsRule): Map<string, Totals> {
  const totals = new Map(teams.map((team) => [team.id, emptyTotals(team)]));
  for (const result of results) {
    const home = totals.get(result.homeTeamId);
    const away = totals.get(result.awayTeamId);
    if (!home || !away) continue;
    const outcome = Math.sign(result.homeScore - result.awayScore);
    totals.set(home.teamId, addResult(home, result.homeScore, result.awayScore, outcome, rule));
    totals.set(away.teamId, addResult(away, result.awayScore, result.homeScore, -outcome, rule));
  }
  return totals;
}

type OverallCriterion = Exclude<TieBreaker, `HEAD_TO_HEAD_${string}`>;

const OVERALL_VALUE: Record<OverallCriterion, (row: Totals) => number | string> = {
  POINTS: (row) => row.points,
  GOAL_DIFFERENCE: (row) => row.goalDifference,
  GOALS_FOR: (row) => row.goalsFor,
  WINS: (row) => row.won,
  NAME: (row) => row.name.toLocaleLowerCase("en"),
};

const HEAD_TO_HEAD_FIELD = {
  HEAD_TO_HEAD_POINTS: "points",
  HEAD_TO_HEAD_GOAL_DIFFERENCE: "goalDifference",
  HEAD_TO_HEAD_GOALS_FOR: "goalsFor",
} as const;

function criterionValues(
  criterion: TieBreaker,
  group: readonly Totals[],
  results: readonly StandingsResult[],
  rule: PointsRule,
): Map<string, number | string> {
  if (criterion in HEAD_TO_HEAD_FIELD) {
    const field = HEAD_TO_HEAD_FIELD[criterion as keyof typeof HEAD_TO_HEAD_FIELD];
    const miniLeague = tally(group.map((row) => ({ id: row.teamId, name: row.name })), results, rule);
    return new Map(group.map((row) => [row.teamId, miniLeague.get(row.teamId)![field]]));
  }
  const getter = OVERALL_VALUE[criterion as OverallCriterion];
  return new Map(group.map((row) => [row.teamId, getter(row)]));
}

/** Orders a tied group by the criteria from `index` onwards (higher numbers first, names A→Z). */
function rank(group: Totals[], criteria: readonly TieBreaker[], index: number, results: readonly StandingsResult[], rule: PointsRule): Totals[] {
  if (group.length <= 1 || index >= criteria.length) {
    return [...group].sort((a, b) => a.name.localeCompare(b.name, "en") || a.teamId.localeCompare(b.teamId));
  }
  const values = criterionValues(criteria[index]!, group, results, rule);
  const buckets = new Map<number | string, Totals[]>();
  for (const row of group) {
    const value = values.get(row.teamId)!;
    buckets.set(value, [...(buckets.get(value) ?? []), row]);
  }
  const ordered = [...buckets.keys()].sort((a, b) =>
    typeof a === "string" && typeof b === "string" ? a.localeCompare(b, "en") : Number(b) - Number(a),
  );
  return ordered.flatMap((value) => rank(buckets.get(value)!, criteria, index + 1, results, rule));
}

export function computeStandings(
  teams: readonly StandingsTeam[],
  results: readonly StandingsResult[],
  rule: PointsRule,
  tieBreakers: readonly TieBreaker[] = DEFAULT_TIE_BREAKERS,
): StandingRow[] {
  const criteria: TieBreaker[] =
    tieBreakers[0] === "POINTS" ? [...tieBreakers] : ["POINTS", ...tieBreakers.filter((criterion) => criterion !== "POINTS")];
  const totals = [...tally(teams, results, rule).values()];
  return rank(totals, criteria, 0, results, rule).map((row, index) => ({ ...row, position: index + 1 }));
}
