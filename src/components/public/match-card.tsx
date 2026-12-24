import Link from "next/link";
import { MapPin } from "lucide-react";
import { TeamCrest } from "@/components/public/team-crest";
import { formatDate, formatTime, humanize } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PublicMatch, PublicMatchState, PublicSide } from "@/services/public/types";

const STATE_LABEL: Record<PublicMatchState, string> = {
  SCHEDULED: "Scheduled",
  LIVE: "Live",
  HALF_TIME: "Half-time",
  FINAL: "Full time",
  AWAITING_RESULT: "Result pending",
  POSTPONED: "Postponed",
  CANCELLED: "Cancelled",
};

export function MatchStateBadge({ state, scheduledAt }: { state: PublicMatchState; scheduledAt: Date | null }) {
  if (state === "LIVE" || state === "HALF_TIME") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-danger px-2.5 py-0.5 font-display text-xs font-bold uppercase tracking-wider text-white">
        <span className="relative flex size-2" aria-hidden>
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-white/80" />
          <span className="relative inline-flex size-2 rounded-full bg-white" />
        </span>
        {STATE_LABEL[state]}
      </span>
    );
  }
  if (state === "SCHEDULED") {
    return (
      <span className="font-display text-sm font-bold tabular-nums text-forest-800">
        {scheduledAt ? formatTime(scheduledAt) : "Time TBC"}
      </span>
    );
  }
  const tone =
    state === "FINAL"
      ? "bg-forest-800 text-cream"
      : state === "CANCELLED"
        ? "bg-charcoal-700 text-cream"
        : "bg-warning/15 text-warning";
  return (
    <span className={cn("rounded-full px-2.5 py-0.5 font-display text-xs font-bold uppercase tracking-wider", tone)}>
      {state === "FINAL" ? "FT" : STATE_LABEL[state]}
    </span>
  );
}

export function stageLabel(match: Pick<PublicMatch, "stage" | "groupName" | "knockoutRound" | "round">): string {
  if (match.knockoutRound) return humanize(match.knockoutRound);
  if (match.groupName) return `${match.groupName} · Round ${match.round}`;
  return `${match.stage.name} · Round ${match.round}`;
}

function SideName({ side, align, winner }: { side: PublicSide; align: "left" | "right"; winner: boolean }) {
  const name = side.team?.shortName ?? side.team?.name ?? side.placeholder ?? "To be decided";
  return (
    <div className={cn("flex min-w-0 items-center gap-3", align === "right" && "flex-row-reverse text-right")}>
      <TeamCrest name={side.team?.name ?? name} logoUrl={side.team?.logoUrl ?? null} size="md" />
      <span
        className={cn(
          "truncate font-display text-lg font-bold uppercase leading-tight",
          side.team ? "text-forest-950" : "italic text-charcoal-500",
          winner && "text-forest-800",
        )}
        title={side.team?.name ?? name}
      >
        {name}
      </span>
    </div>
  );
}

/** Fixture / result tile. Links to the match centre. */
export function MatchCard({ match, showDate = true, className }: { match: PublicMatch; showDate?: boolean; className?: string }) {
  const score = match.score;
  const homeWins = Boolean(score && match.state === "FINAL" && score.home > score.away);
  const awayWins = Boolean(score && match.state === "FINAL" && score.away > score.home);
  const live = match.state === "LIVE" || match.state === "HALF_TIME";

  return (
    <Link
      href={`/matches/${encodeURIComponent(match.matchNumber)}`}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-xl border bg-white transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-forest-900/10 focus-visible:ring-2 focus-visible:ring-gold-500",
        live ? "border-danger/40 ring-1 ring-danger/20" : "border-sand-400/70",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-sand-300/80 bg-cream-50 px-4 py-2">
        <p className="truncate text-xs font-semibold uppercase tracking-wider text-charcoal-500">
          <span className="mr-2 rounded bg-forest-800 px-1.5 py-0.5 font-display text-[0.7rem] font-bold text-cream">
            {match.category.code}
          </span>
          {stageLabel(match)}
        </p>
        <MatchStateBadge state={match.state} scheduledAt={match.scheduledAt} />
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-5">
        <SideName side={match.home} align="left" winner={homeWins} />
        <div className="text-center">
          {score ? (
            <p className="font-display text-3xl font-extrabold tabular-nums text-forest-950">
              <span className={cn(awayWins && "text-charcoal-500")}>{score.home}</span>
              <span className="mx-1.5 text-gold-500">–</span>
              <span className={cn(homeWins && "text-charcoal-500")}>{score.away}</span>
            </p>
          ) : (
            <p className="font-display text-xl font-bold uppercase text-gold-600">vs</p>
          )}
          {match.halfTime && match.state === "FINAL" ? (
            <p className="text-[0.7rem] font-medium tabular-nums text-charcoal-500">
              HT {match.halfTime.home}–{match.halfTime.away}
            </p>
          ) : null}
        </div>
        <SideName side={match.away} align="right" winner={awayWins} />
      </div>

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-sand-300/60 px-4 py-2 text-xs text-charcoal-500">
        <span className="font-semibold tabular-nums">
          {showDate && match.scheduledAt ? `${formatDate(match.scheduledAt, { weekday: "short", day: "numeric", month: "short" })} · ` : ""}
          {match.matchNumber}
        </span>
        {match.venue ? (
          <span className="flex min-w-0 items-center gap-1 truncate">
            <MapPin className="size-3.5 shrink-0 text-gold-600" aria-hidden />
            <span className="truncate">
              {match.venue}
              {match.court ? `, ${match.court}` : ""}
            </span>
          </span>
        ) : null}
      </div>
    </Link>
  );
}
