import { CalendarClock, Trophy } from "lucide-react";
import { MatchCard } from "@/components/public/match-card";
import { SectionHeading } from "@/components/public/section-heading";
import { StandingsTable } from "@/components/public/standings-table";
import { DataUnavailable, EmptyState } from "@/components/public/states";
import { listPublicMatches, listPublicStandings } from "@/services/public/competition";
import type { PublicMatch } from "@/services/public/types";

const MATCH_DAY_SIZE = 6;
const RECENT_RESULTS = 4;

function byKickOff(a: PublicMatch, b: PublicMatch): number {
  return (a.scheduledAt?.getTime() ?? Infinity) - (b.scheduledAt?.getTime() ?? Infinity);
}

const isLive = (match: PublicMatch) => match.state === "LIVE" || match.state === "HALF_TIME";

/** Live matches first, then the next scheduled fixtures. */
export async function MatchDay() {
  const matches = await listPublicMatches();
  if (!matches.ok) return <DataUnavailable what="The match schedule" />;
  const live = matches.data.filter(isLive);
  const upcoming = matches.data
    .filter((match) => match.state === "SCHEDULED")
    .toSorted(byKickOff)
    .slice(0, Math.max(0, MATCH_DAY_SIZE - live.length));
  const shown = [...live, ...upcoming];
  if (shown.length === 0) {
    return (
      <EmptyState
        icon={<CalendarClock className="size-6" aria-hidden />}
        title="Fixtures to be announced"
        description="The schedule is published once team registration closes and the draw is made."
      />
    );
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {shown.map((match) => (
        <MatchCard key={match.id} match={match} />
      ))}
    </div>
  );
}

export async function RecentResults() {
  const matches = await listPublicMatches();
  if (!matches.ok) return <DataUnavailable what="Results" />;
  const results = matches.data
    .filter((match) => match.state === "FINAL")
    .toSorted((a, b) => byKickOff(b, a))
    .slice(0, RECENT_RESULTS);
  return (
    <div>
      <SectionHeading eyebrow="Approved results" title="Latest results" action={{ href: "/results", label: "All results" }} />
      <div className="mt-6 grid gap-4">
        {results.length === 0 ? (
          <EmptyState title="No results yet" description="Results appear here once the match officials' scores are approved." />
        ) : (
          results.map((match) => <MatchCard key={match.id} match={match} />)
        )}
      </div>
    </div>
  );
}

export async function StandingsSnapshot() {
  const standings = await listPublicStandings();
  return (
    <div>
      <SectionHeading eyebrow="Group tables" title="Standings" action={{ href: "/standings", label: "Full tables" }} />
      <div className="mt-6 grid gap-4">
        {!standings.ok ? (
          <DataUnavailable what="Standings" />
        ) : standings.data.length === 0 ? (
          <EmptyState
            icon={<Trophy className="size-6" aria-hidden />}
            title="Tables open at throw-off"
            description="Standings are calculated from approved results as soon as the group stage begins."
          />
        ) : (
          standings.data
            .filter((table, index, all) => all.findIndex((other) => other.category.id === table.category.id) === index)
            .map((table) => <StandingsTable key={`${table.stageId}-${table.groupName}`} table={table} compact limit={6} />)
        )}
      </div>
    </div>
  );
}
