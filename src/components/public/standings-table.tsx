import Link from "next/link";
import { TeamCrest } from "@/components/public/team-crest";
import { cn } from "@/lib/utils";
import type { PublicStandingsTable } from "@/services/public/competition";

interface StandingsTableProps {
  table: PublicStandingsTable;
  /** Compact view (home page): position, team, played, goal difference and points only. */
  compact?: boolean;
  limit?: number;
  highlightTeamId?: string;
}

export function StandingsTable({ table, compact = false, limit, highlightTeamId }: StandingsTableProps) {
  const rows = limit ? table.rows.slice(0, limit) : table.rows;
  const title = [table.category.name, table.groupName ?? table.stageName].join(" · ");
  return (
    <div className="overflow-hidden rounded-xl border border-sand-400/70 bg-white">
      <div className="flex items-center justify-between border-b border-sand-300 bg-forest-900 px-4 py-2.5">
        <h3 className="font-display text-base font-bold uppercase tracking-wide text-cream">{title}</h3>
        {table.advancing ? (
          <span className="text-[0.7rem] font-semibold uppercase tracking-wider text-gold-400">Top {table.advancing} advance</span>
        ) : null}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[22rem] text-sm">
          <caption className="sr-only">Standings for {title}</caption>
          <thead>
            <tr className="border-b border-sand-300 text-[0.7rem] font-bold uppercase tracking-wider text-charcoal-500">
              <th scope="col" className="w-10 py-2 pl-4 text-left">#</th>
              <th scope="col" className="py-2 text-left">Team</th>
              <th scope="col" className="w-9 py-2 text-center" title="Played">P</th>
              {compact ? null : (
                <>
                  <th scope="col" className="w-9 py-2 text-center" title="Won">W</th>
                  <th scope="col" className="w-9 py-2 text-center" title="Drawn">D</th>
                  <th scope="col" className="w-9 py-2 text-center" title="Lost">L</th>
                  <th scope="col" className="hidden w-12 py-2 text-center sm:table-cell" title="Goals for">GF</th>
                  <th scope="col" className="hidden w-12 py-2 text-center sm:table-cell" title="Goals against">GA</th>
                </>
              )}
              <th scope="col" className="w-12 py-2 text-center" title="Goal difference">GD</th>
              <th scope="col" className="w-12 py-2 pr-4 text-center" title="Points">Pts</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const qualifies = table.advancing !== null && row.position <= table.advancing;
              return (
                <tr
                  key={row.team.id}
                  className={cn(
                    "border-b border-sand-300/60 last:border-0",
                    row.team.id === highlightTeamId && "bg-gold-100/60",
                  )}
                >
                  <td className="py-2.5 pl-4">
                    <span
                      className={cn(
                        "inline-flex size-6 items-center justify-center rounded font-display text-sm font-bold tabular-nums",
                        qualifies ? "bg-forest-800 text-cream" : "text-charcoal-700",
                      )}
                    >
                      {row.position}
                    </span>
                  </td>
                  <td className="py-2.5">
                    <Link href={`/teams/${row.team.slug}`} className="flex items-center gap-2.5 font-semibold text-forest-950 hover:text-gold-700">
                      <TeamCrest name={row.team.name} logoUrl={row.team.logoUrl} size="sm" />
                      <span className="truncate">{row.team.name}</span>
                    </Link>
                  </td>
                  <td className="text-center tabular-nums">{row.played}</td>
                  {compact ? null : (
                    <>
                      <td className="text-center tabular-nums">{row.won}</td>
                      <td className="text-center tabular-nums">{row.drawn}</td>
                      <td className="text-center tabular-nums">{row.lost}</td>
                      <td className="hidden text-center tabular-nums sm:table-cell">{row.goalsFor}</td>
                      <td className="hidden text-center tabular-nums sm:table-cell">{row.goalsAgainst}</td>
                    </>
                  )}
                  <td className="text-center tabular-nums text-charcoal-700">
                    {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                  </td>
                  <td className="pr-4 text-center font-display text-base font-extrabold tabular-nums text-forest-900">{row.points}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
