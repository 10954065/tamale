/**
 * Round-robin pairing using the circle (Berger) method. Every team meets every other
 * team once per leg; home and away alternate so that no team is permanently at home.
 * With an odd number of teams, one team rests each round.
 */
export interface Pairing<T> {
  round: number;
  leg: number;
  home: T;
  away: T;
}

export function roundRobin<T>(teams: readonly T[], legs = 1): Pairing<T>[] {
  if (teams.length < 2) return [];
  const slots: (T | null)[] = teams.length % 2 === 0 ? [...teams] : [...teams, null];
  const size = slots.length;
  const roundsPerLeg = size - 1;
  const firstLeg: Omit<Pairing<T>, "leg">[] = [];

  let rotation = [...slots];
  for (let round = 0; round < roundsPerLeg; round += 1) {
    for (let i = 0; i < size / 2; i += 1) {
      const a = rotation[i];
      const b = rotation[size - 1 - i];
      if (a === null || a === undefined || b === null || b === undefined) continue;
      // Teams on the top row are at home; only the fixed team alternates. As teams
      // rotate between rows this keeps home counts within one of each other.
      const swap = i === 0 && round % 2 === 1;
      firstLeg.push({ round: round + 1, home: swap ? b : a, away: swap ? a : b });
    }
    rotation = [rotation[0]!, rotation[size - 1]!, ...rotation.slice(1, size - 1)];
  }

  const pairings: Pairing<T>[] = firstLeg.map((pairing) => ({ ...pairing, leg: 1 }));
  for (let leg = 2; leg <= legs; leg += 1) {
    const mirrored = leg % 2 === 0;
    for (const pairing of firstLeg) {
      pairings.push({
        round: pairing.round + roundsPerLeg * (leg - 1),
        leg,
        home: mirrored ? pairing.away : pairing.home,
        away: mirrored ? pairing.home : pairing.away,
      });
    }
  }
  return pairings;
}
