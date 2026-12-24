import { MatchCard } from "@/components/public/match-card";
import { groupMatchesByDay } from "@/lib/match-days";
import type { PublicMatch } from "@/services/public/types";

export function MatchDayList({ matches, order = "asc" }: { matches: PublicMatch[]; order?: "asc" | "desc" }) {
  return (
    <div className="space-y-10">
      {groupMatchesByDay(matches, order).map((day) => (
        <section key={day.key} aria-labelledby={`day-${day.key}`}>
          <h2 id={`day-${day.key}`} className="flex items-center gap-3 font-display text-xl font-extrabold uppercase text-forest-900">
            <span className="h-5 w-1.5 rounded-full bg-gold-500" aria-hidden />
            {day.label}
            <span className="text-sm font-semibold normal-case text-charcoal-500">
              {day.matches.length} {day.matches.length === 1 ? "match" : "matches"}
            </span>
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {day.matches.map((match) => (
              <MatchCard key={match.id} match={match} showDate={false} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
