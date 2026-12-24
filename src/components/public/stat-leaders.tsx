import Link from "next/link";
import { TeamCrest } from "@/components/public/team-crest";
import { cn } from "@/lib/utils";
import type { PlayerStatLine } from "@/services/public/teams";

interface StatLeadersProps {
  title: string;
  lines: PlayerStatLine[];
  value: (line: PlayerStatLine) => number;
  unit: string;
  limit?: number;
  className?: string;
}

/** Ranked leaderboard (top scorers, assists, saves) from approved statistics only. */
export function StatLeaders({ title, lines, value, unit, limit = 5, className }: StatLeadersProps) {
  const ranked = lines
    .filter((line) => value(line) > 0)
    .toSorted((a, b) => value(b) - value(a) || a.player.name.localeCompare(b.player.name))
    .slice(0, limit);

  return (
    <div className={cn("overflow-hidden rounded-xl border border-sand-400/70 bg-white", className)}>
      <h3 className="border-b border-sand-300 bg-forest-900 px-4 py-2.5 font-display text-base font-bold uppercase tracking-wide text-cream">
        {title}
      </h3>
      {ranked.length === 0 ? (
        <p className="px-4 py-6 text-sm text-charcoal-500">No {unit} recorded yet.</p>
      ) : (
        <ol className="divide-y divide-sand-300/60">
          {ranked.map((line, index) => (
            <li key={`${line.player.id}-${line.category.id}`} className="flex items-center gap-3 px-4 py-2.5">
              <span
                className={cn(
                  "w-6 text-center font-display text-lg font-extrabold tabular-nums",
                  index === 0 ? "text-gold-600" : "text-charcoal-500",
                )}
              >
                {index + 1}
              </span>
              <TeamCrest name={line.team.name} logoUrl={line.team.logoUrl} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-forest-950">{line.player.name}</p>
                <Link href={`/teams/${line.team.slug}`} className="block truncate text-xs text-charcoal-500 hover:text-gold-700">
                  {line.team.name} · {line.category.code}
                </Link>
              </div>
              <span className="font-display text-2xl font-extrabold tabular-nums text-forest-900">
                {value(line)}
                <span className="sr-only"> {unit}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
