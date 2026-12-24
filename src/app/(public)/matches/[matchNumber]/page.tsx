import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, CalendarDays, MapPin } from "lucide-react";
import { AutoRefresh } from "@/components/public/auto-refresh";
import { MatchStateBadge, stageLabel } from "@/components/public/match-card";
import { SectionHeading } from "@/components/public/section-heading";
import { CardGridSkeleton } from "@/components/public/skeletons";
import { DataUnavailable, EmptyState } from "@/components/public/states";
import { TeamCrest } from "@/components/public/team-crest";
import { formatDateLong, formatTime, humanize } from "@/lib/format";
import { getPublicMatch, type PublicMatchDetail } from "@/services/public/competition";
import type { PublicSide } from "@/services/public/types";
import { MatchTimeline } from "./timeline";

export async function generateMetadata({ params }: PageProps<"/matches/[matchNumber]">): Promise<Metadata> {
  const { matchNumber } = await params;
  const match = await getPublicMatch(decodeURIComponent(matchNumber));
  if (!match.ok || !match.data) return { title: "Match centre" };
  const { home, away } = match.data;
  const name = (side: PublicSide) => side.team?.name ?? side.placeholder ?? "TBD";
  return { title: `${name(home)} v ${name(away)}`, description: `${match.data.category.name} · ${stageLabel(match.data)}` };
}

function Side({ side, align }: { side: PublicSide; align: "left" | "right" }) {
  const name = side.team?.name ?? side.placeholder ?? "To be decided";
  const content = (
    <>
      <TeamCrest name={name} logoUrl={side.team?.logoUrl ?? null} size="xl" />
      <p className="mt-3 font-display text-xl font-extrabold uppercase leading-tight text-cream sm:text-3xl">{name}</p>
    </>
  );
  const classes = `flex min-w-0 flex-col items-center text-center ${align === "left" ? "sm:items-start sm:text-left" : "sm:items-end sm:text-right"}`;
  return side.team ? (
    <Link href={`/teams/${side.team.slug}`} className={`${classes} hover:opacity-90`}>
      {content}
    </Link>
  ) : (
    <div className={classes}>{content}</div>
  );
}

function ScoreLine({ match }: { match: PublicMatchDetail }) {
  return (
    <div className="text-center" aria-live="polite">
      {match.score ? (
        <p className="font-display text-6xl font-extrabold tabular-nums sm:text-8xl">
          {match.score.home}
          <span className="mx-2 text-gold-500">–</span>
          {match.score.away}
        </p>
      ) : (
        <p className="font-display text-4xl font-extrabold uppercase text-gold-400">{match.scheduledAt ? formatTime(match.scheduledAt) : "vs"}</p>
      )}
      {match.halfTime ? (
        <p className="mt-1 text-sm tabular-nums text-cream/70">
          Half-time {match.halfTime.home}–{match.halfTime.away}
        </p>
      ) : null}
      {match.decidedBy && match.decidedBy !== "REGULATION" ? (
        <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-gold-400">{humanize(match.decidedBy)}</p>
      ) : null}
    </div>
  );
}

function Scoreboard({ match }: { match: PublicMatchDetail }) {
  return (
    <section className="relative isolate overflow-hidden bg-forest-900 text-cream">
      <div className="absolute inset-0 -z-10 pattern-sirigu opacity-80" aria-hidden />
      <div className="mx-auto max-w-5xl px-4 pb-12 pt-10 sm:px-6">
        <Link href="/fixtures" className="inline-flex items-center gap-1.5 text-sm font-semibold text-cream/70 hover:text-gold-400">
          <ArrowLeft className="size-4" aria-hidden /> Fixtures
        </Link>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-center">
          <span className="rounded bg-gold-500 px-2 py-0.5 font-display text-sm font-extrabold text-forest-950">{match.category.code}</span>
          <span className="font-display text-sm font-bold uppercase tracking-[0.2em] text-gold-200">{stageLabel(match)}</span>
          <MatchStateBadge state={match.state} scheduledAt={match.scheduledAt} />
        </div>
        <div className="mt-8 grid grid-cols-[1fr_auto_1fr] items-center gap-4 sm:gap-8">
          <Side side={match.home} align="left" />
          <ScoreLine match={match} />
          <Side side={match.away} align="right" />
        </div>
        <div className="mt-10 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-cream/75">
          <span className="flex items-center gap-1.5">
            <CalendarDays className="size-4 text-gold-400" aria-hidden />
            {match.scheduledAt ? `${formatDateLong(match.scheduledAt)}, ${formatTime(match.scheduledAt)}` : "Date to be confirmed"}
          </span>
          {match.venue ? (
            <span className="flex items-center gap-1.5">
              <MapPin className="size-4 text-gold-400" aria-hidden />
              {match.venue}
              {match.court ? `, ${match.court}` : ""}
            </span>
          ) : null}
          <span className="tabular-nums">Match {match.matchNumber}</span>
        </div>
        {match.statusNote ? <p className="mt-4 text-center text-sm text-gold-200">{match.statusNote}</p> : null}
      </div>
      <div className="zigzag-rule opacity-70" aria-hidden />
    </section>
  );
}

function Lineups({ match }: { match: PublicMatchDetail }) {
  if (match.lineups.length === 0) return null;
  const sides = [
    { key: "home" as const, side: match.home },
    { key: "away" as const, side: match.away },
  ];
  return (
    <section aria-labelledby="lineups-heading">
      <SectionHeading id="lineups-heading" eyebrow="Match sheet" title="Line-ups" />
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        {sides.map(({ key, side }) => (
          <div key={key} className="overflow-hidden rounded-xl border border-sand-400/70 bg-white">
            <h3 className="bg-forest-900 px-4 py-2.5 font-display text-base font-bold uppercase text-cream">
              {side.team?.name ?? side.placeholder ?? "TBD"}
            </h3>
            <ul className="divide-y divide-sand-300/60">
              {match.lineups
                .filter((entry) => entry.side === key)
                .map((entry) => (
                  <li key={entry.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                    <span className="w-8 font-display text-lg font-extrabold tabular-nums text-gold-700">{entry.jerseyNumber}</span>
                    <span className="flex-1 font-medium text-forest-950">{entry.name}</span>
                    {entry.isStarting ? null : <span className="text-xs uppercase tracking-wider text-charcoal-500">Sub</span>}
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function Timeline({ match, live }: { match: PublicMatchDetail; live: boolean }) {
  const notStarted = match.state === "SCHEDULED";
  return (
    <section aria-labelledby="timeline-heading">
      <SectionHeading id="timeline-heading" eyebrow={live ? "Updating live" : "Play by play"} title="Match events" />
      <div className="mt-6">
        {match.events.length === 0 ? (
          <EmptyState
            title={notStarted ? "Match not started" : "No events recorded"}
            description={
              notStarted
                ? "Goals, cards and suspensions appear here as the table officials record them."
                : "Events for this match have not been published."
            }
          />
        ) : (
          <MatchTimeline events={match.events} />
        )}
      </div>
    </section>
  );
}

async function MatchCentre({ params }: Pick<PageProps<"/matches/[matchNumber]">, "params">) {
  const { matchNumber } = await params;
  const result = await getPublicMatch(decodeURIComponent(matchNumber));
  if (!result.ok) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <DataUnavailable what="The match centre" />
        <AutoRefresh />
      </div>
    );
  }
  const match = result.data;
  if (!match) notFound();
  const live = match.state === "LIVE" || match.state === "HALF_TIME";

  return (
    <>
      {live ? <AutoRefresh intervalMs={15_000} /> : null}
      <Scoreboard match={match} />
      <div className="mx-auto max-w-5xl space-y-14 px-4 py-12 sm:px-6">
        <Timeline match={match} live={live} />
        <Lineups match={match} />
      </div>
    </>
  );
}

export default function MatchPage({ params }: PageProps<"/matches/[matchNumber]">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
          <CardGridSkeleton count={2} />
        </div>
      }
    >
      <MatchCentre params={params} />
    </Suspense>
  );
}
