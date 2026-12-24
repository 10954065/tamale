import { describe, expect, it } from "vitest";
import { computeStandings, parseTieBreakers, type StandingsResult } from "@/lib/competition/standings";
import { roundRobin } from "@/lib/competition/round-robin";

const rule = { win: 2, draw: 1, loss: 0 };
const teams = [
  { id: "a", name: "Alpha" },
  { id: "b", name: "Bravo" },
  { id: "c", name: "Charlie" },
  { id: "d", name: "Delta" },
];
const result = (homeTeamId: string, awayTeamId: string, homeScore: number, awayScore: number): StandingsResult => ({
  homeTeamId,
  awayTeamId,
  homeScore,
  awayScore,
});

describe("computeStandings", () => {
  it("tallies played, results, goals and points", () => {
    const table = computeStandings(teams, [result("a", "b", 30, 25), result("c", "d", 22, 22)], rule);
    const alpha = table.find((row) => row.teamId === "a")!;
    expect(alpha).toMatchObject({ played: 1, won: 1, goalsFor: 30, goalsAgainst: 25, goalDifference: 5, points: 2, position: 1 });
    const charlie = table.find((row) => row.teamId === "c")!;
    expect(charlie).toMatchObject({ drawn: 1, points: 1 });
  });

  it("uses the configured points rule", () => {
    const table = computeStandings(teams, [result("a", "b", 30, 25)], { win: 3, draw: 1, loss: 0 });
    expect(table[0]).toMatchObject({ teamId: "a", points: 3 });
  });

  const twoWayTie = [
    result("a", "b", 21, 20),
    result("b", "c", 40, 10),
    result("a", "d", 20, 25),
    result("d", "c", 30, 20),
    result("b", "d", 20, 30),
  ];

  it("breaks a two-way points tie on head-to-head before goal difference", () => {
    // A and B both finish on 2 points. B has the far better goal difference, but A beat B.
    const table = computeStandings(teams, twoWayTie, rule);
    expect(table.map((row) => row.teamId)).toEqual(["d", "a", "b", "c"]);
  });

  it("re-applies head-to-head among the teams still tied in a three-way tie", () => {
    // All on 2 points. Head-to-head goal difference: a -10, b +5, c +5.
    // b and c remain tied, so their own meeting decides: b beat c.
    const table = computeStandings(teams.slice(0, 3), [result("a", "b", 25, 20), result("b", "c", 30, 20), result("c", "a", 35, 20)], rule);
    expect(table.map((row) => row.teamId)).toEqual(["b", "c", "a"]);
  });

  it("orders by goal difference when head-to-head is not configured", () => {
    const table = computeStandings(teams, twoWayTie, rule, ["POINTS", "GOAL_DIFFERENCE", "NAME"]);
    expect(table.map((row) => row.teamId)).toEqual(["d", "b", "a", "c"]);
  });

  it("orders teams with nothing played alphabetically", () => {
    expect(computeStandings(teams, [], rule).map((row) => row.name)).toEqual(["Alpha", "Bravo", "Charlie", "Delta"]);
  });

  it("ignores results involving teams outside the table", () => {
    const table = computeStandings(teams.slice(0, 2), [result("a", "z", 10, 0)], rule);
    expect(table.every((row) => row.played === 0)).toBe(true);
  });

  it("parses stored tie-breakers defensively", () => {
    expect(parseTieBreakers(["GOAL_DIFFERENCE", "bogus", "GOAL_DIFFERENCE"])).toEqual(["GOAL_DIFFERENCE"]);
    expect(parseTieBreakers("nope")[0]).toBe("POINTS");
  });
});

describe("roundRobin", () => {
  it("pairs every team with every other team exactly once", () => {
    const pairings = roundRobin(["a", "b", "c", "d", "e", "f"]);
    expect(pairings).toHaveLength(15);
    const keys = new Set(pairings.map((p) => [p.home, p.away].sort().join("-")));
    expect(keys.size).toBe(15);
    expect(Math.max(...pairings.map((p) => p.round))).toBe(5);
  });

  it("gives each team at most one match per round", () => {
    const pairings = roundRobin(["a", "b", "c", "d", "e"]);
    for (let round = 1; round <= 5; round += 1) {
      const playing = pairings.filter((p) => p.round === round).flatMap((p) => [p.home, p.away]);
      expect(new Set(playing).size).toBe(playing.length);
    }
    expect(pairings).toHaveLength(10);
  });

  it("mirrors home and away in the second leg", () => {
    const pairings = roundRobin(["a", "b", "c", "d"], 2);
    expect(pairings).toHaveLength(12);
    const first = pairings.find((p) => p.leg === 1)!;
    const mirror = pairings.find((p) => p.leg === 2 && p.home === first.away && p.away === first.home);
    expect(mirror).toBeDefined();
  });

  it("balances home matches", () => {
    const pairings = roundRobin(["a", "b", "c", "d", "e", "f"]);
    const homeCounts = ["a", "b", "c", "d", "e", "f"].map((team) => pairings.filter((p) => p.home === team).length);
    expect(Math.max(...homeCounts) - Math.min(...homeCounts)).toBeLessThanOrEqual(1);
  });
});
