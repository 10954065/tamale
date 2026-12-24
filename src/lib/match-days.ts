import { dayKey, formatDateLong } from "@/lib/format";

const UNSCHEDULED = "unscheduled";

interface Schedulable {
  matchNumber: string;
  scheduledAt: Date | null;
}

export interface MatchDayGroup<T extends Schedulable> {
  /** YYYY-MM-DD in the tournament time zone, or "unscheduled". */
  key: string;
  label: string;
  matches: T[];
}

/**
 * Groups matches by calendar day in the tournament time zone. Days and matches are sorted
 * in the requested direction; matches without a date are always listed last.
 */
export function groupMatchesByDay<T extends Schedulable>(matches: readonly T[], order: "asc" | "desc"): MatchDayGroup<T>[] {
  const direction = order === "asc" ? 1 : -1;
  const time = (match: T) => match.scheduledAt?.getTime() ?? 0;
  const days = new Map<string, MatchDayGroup<T>>();
  for (const match of matches) {
    const key = dayKey(match.scheduledAt) ?? UNSCHEDULED;
    const day = days.get(key) ?? { key, label: match.scheduledAt ? formatDateLong(match.scheduledAt) : "Date to be confirmed", matches: [] };
    days.set(key, { ...day, matches: [...day.matches, match] });
  }
  return [...days.values()]
    .map((day) => ({
      ...day,
      matches: day.matches.toSorted((a, b) => (time(a) - time(b)) * direction || a.matchNumber.localeCompare(b.matchNumber)),
    }))
    .toSorted((a, b) => {
      if (a.key === UNSCHEDULED) return 1;
      if (b.key === UNSCHEDULED) return -1;
      return a.key.localeCompare(b.key) * direction;
    });
}
