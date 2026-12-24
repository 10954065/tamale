import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Lock } from "lucide-react";
import { MatchDayList } from "@/components/public/match-day-list";
import { PlayerCard } from "@/components/public/player-card";
import { SectionHeading } from "@/components/public/section-heading";
import { CardGridSkeleton } from "@/components/public/skeletons";
import { DataUnavailable, EmptyState } from "@/components/public/states";
import { TeamCrest } from "@/components/public/team-crest";
import { listPublicMatches } from "@/services/public/competition";
import { getPublicTeam, type PublicTeamDetail } from "@/services/public/teams";

export async function generateMetadata({ params }: PageProps<"/teams/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const team = await getPublicTeam(slug);
  if (!team.ok || !team.data) return { title: "Team" };
  return { title: team.data.name, description: `${team.data.name} — ${team.data.category.name}, ${team.data.district}.` };
}

function TeamRecord({ record }: { record: NonNullable<PublicTeamDetail["record"]> }) {
  const items = [
    { label: "Played", value: record.played },
    { label: "Won", value: record.won },
    { label: "Drawn", value: record.drawn },
    { label: "Lost", value: record.lost },
    { label: "Goals", value: `${record.goalsFor}:${record.goalsAgainst}` },
  ];
  return (
    <dl className="mt-8 grid max-w-2xl grid-cols-5 divide-x divide-cream/15 rounded-xl border border-cream/15 bg-forest-950/40">
      {items.map((item) => (
        <div key={item.label} className="px-2 py-3 text-center">
          <dd className="font-display text-2xl font-extrabold tabular-nums text-cream sm:text-3xl">{item.value}</dd>
          <dt className="text-[0.65rem] font-semibold uppercase tracking-widest text-cream/60">{item.label}</dt>
        </div>
      ))}
    </dl>
  );
}

async function TeamMatches({ teamId }: { teamId: string }) {
  const matches = await listPublicMatches();
  if (!matches.ok) return <DataUnavailable what="This team's matches" />;
  const own = matches.data.filter((match) => match.home.team?.id === teamId || match.away.team?.id === teamId);
  if (own.length === 0) return <EmptyState title="No matches scheduled yet" description="Fixtures appear once the schedule is published." />;
  return <MatchDayList matches={own} />;
}

function Squad({ team }: { team: PublicTeamDetail }) {
  if (!team.rosterPublic) {
    return (
      <EmptyState
        icon={<Lock className="size-6" aria-hidden />}
        title="Squad lists are not public"
        description="The organisers have chosen not to publish team rosters."
      />
    );
  }
  if (team.players.length === 0) {
    return <EmptyState title="No approved players yet" description="Players appear here once their registration is approved." />;
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {team.players.map((player) => (
        <PlayerCard key={player.id} player={player} showTeam={false} />
      ))}
    </div>
  );
}

async function TeamProfile({ params }: Pick<PageProps<"/teams/[slug]">, "params">) {
  const { slug } = await params;
  const result = await getPublicTeam(slug);
  if (!result.ok) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <DataUnavailable what="This team profile" />
      </div>
    );
  }
  const team = result.data;
  if (!team) notFound();

  return (
    <>
      <section className="relative isolate overflow-hidden bg-forest-900 text-cream">
        <div className="absolute inset-0 -z-10 pattern-sirigu opacity-80" aria-hidden />
        <div className="mx-auto max-w-7xl px-4 pb-12 pt-10 sm:px-6">
          <Link href="/teams" className="inline-flex items-center gap-1.5 text-sm font-semibold text-cream/70 hover:text-gold-400">
            <ArrowLeft className="size-4" aria-hidden /> All teams
          </Link>
          <div className="mt-6 flex flex-wrap items-center gap-6">
            <TeamCrest name={team.name} logoUrl={team.logoUrl} size="xl" className="rounded-xl bg-cream/5 p-2" />
            <div className="min-w-0">
              <p className="font-display text-sm font-bold uppercase tracking-[0.3em] text-gold-400">{team.category.name}</p>
              <h1 className="mt-2 text-4xl font-extrabold uppercase leading-none sm:text-6xl">{team.name}</h1>
              <p className="mt-3 text-cream/75">{[team.institution, team.district, team.region].filter(Boolean).join(" · ")}</p>
            </div>
          </div>
          {team.record && team.record.played > 0 ? <TeamRecord record={team.record} /> : null}
        </div>
        <div className="zigzag-rule opacity-70" aria-hidden />
      </section>

      <div className="mx-auto max-w-7xl space-y-16 px-4 py-12 sm:px-6">
        <section aria-labelledby="squad-heading">
          <SectionHeading id="squad-heading" eyebrow="Approved squad" title="Players" />
          <div className="mt-6">
            <Squad team={team} />
          </div>
        </section>

        {team.staff.length > 0 ? (
          <section aria-labelledby="staff-heading">
            <SectionHeading id="staff-heading" eyebrow="Bench" title="Coaches & officials" />
            <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {team.staff.map((member) => (
                <li key={member.id} className="rounded-xl border border-sand-400/70 bg-white px-4 py-3">
                  <p className="font-semibold text-forest-950">{member.name}</p>
                  <p className="text-sm text-charcoal-500">{member.role}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section aria-labelledby="matches-heading">
          <SectionHeading id="matches-heading" eyebrow="Schedule & results" title="Matches" />
          <div className="mt-6">
            <Suspense fallback={<CardGridSkeleton count={3} />}>
              <TeamMatches teamId={team.id} />
            </Suspense>
          </div>
        </section>
      </div>
    </>
  );
}

export default function TeamPage({ params }: PageProps<"/teams/[slug]">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <CardGridSkeleton />
        </div>
      }
    >
      <TeamProfile params={params} />
    </Suspense>
  );
}
