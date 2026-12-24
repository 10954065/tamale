import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BarChart3 } from "lucide-react";
import { CategoryFilter, pickCategory } from "@/components/public/category-filter";
import { PageHero } from "@/components/public/page-hero";
import { SectionHeading } from "@/components/public/section-heading";
import { TableSkeleton } from "@/components/public/skeletons";
import { StatLeaders } from "@/components/public/stat-leaders";
import { DataUnavailable, EmptyState } from "@/components/public/states";
import { TeamCrest } from "@/components/public/team-crest";
import { getPublicEdition } from "@/services/public/edition";
import { listPlayerStatistics, listTeamStatistics, type TeamStatLine } from "@/services/public/teams";

export const metadata: Metadata = {
  title: "Statistics",
  description: "Top scorers, assists, goalkeeping and discipline, from approved match records.",
};

function TeamTable({ lines }: { lines: TeamStatLine[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-sand-400/70 bg-white">
      <table className="w-full min-w-[40rem] text-sm">
        <caption className="sr-only">Team statistics</caption>
        <thead>
          <tr className="border-b border-sand-300 bg-forest-900 text-[0.7rem] font-bold uppercase tracking-wider text-cream">
            <th scope="col" className="py-2.5 pl-4 text-left">Team</th>
            <th scope="col" className="py-2.5 text-center" title="Played">P</th>
            <th scope="col" className="py-2.5 text-center" title="Won">W</th>
            <th scope="col" className="py-2.5 text-center" title="Goals for">GF</th>
            <th scope="col" className="py-2.5 text-center" title="Goals against">GA</th>
            <th scope="col" className="py-2.5 text-center" title="Goals per match">GF/M</th>
            <th scope="col" className="py-2.5 text-center" title="Yellow cards">YC</th>
            <th scope="col" className="py-2.5 text-center" title="2-minute suspensions">2′</th>
            <th scope="col" className="py-2.5 pr-4 text-center" title="Red cards">RC</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={`${line.team.id}-${line.category.id}`} className="border-b border-sand-300/60 last:border-0">
              <td className="py-2.5 pl-4">
                <Link href={`/teams/${line.team.slug}`} className="flex items-center gap-2.5 font-semibold text-forest-950 hover:text-gold-700">
                  <TeamCrest name={line.team.name} logoUrl={line.team.logoUrl} size="sm" />
                  <span className="truncate">{line.team.name}</span>
                  <span className="text-xs font-normal text-charcoal-500">{line.category.code}</span>
                </Link>
              </td>
              <td className="text-center tabular-nums">{line.played}</td>
              <td className="text-center tabular-nums">{line.won}</td>
              <td className="text-center font-semibold tabular-nums">{line.goalsFor}</td>
              <td className="text-center tabular-nums">{line.goalsAgainst}</td>
              <td className="text-center tabular-nums">{line.played ? (line.goalsFor / line.played).toFixed(1) : "–"}</td>
              <td className="text-center tabular-nums">{line.yellowCards}</td>
              <td className="text-center tabular-nums">{line.suspensions}</td>
              <td className="pr-4 text-center tabular-nums">{line.redCards}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function Statistics({ searchParams }: Pick<PageProps<"/statistics">, "searchParams">) {
  const [params, edition, players, teams] = await Promise.all([searchParams, getPublicEdition(), listPlayerStatistics(), listTeamStatistics()]);
  if (!players.ok || !teams.ok) return <DataUnavailable what="Statistics" />;
  const categories = edition.ok && edition.data ? edition.data.categories : [];
  const active = pickCategory(params.category, categories);
  const playerLines = players.data.filter((line) => !active || line.category.code === active);
  const teamLines = teams.data.filter((line) => line.played > 0 && (!active || line.category.code === active));

  if (playerLines.length === 0 && teamLines.length === 0) {
    return (
      <div className="space-y-8">
        <CategoryFilter basePath="/statistics" categories={categories} active={active} />
        <EmptyState
          icon={<BarChart3 className="size-6" aria-hidden />}
          title="No statistics yet"
          description="Statistics are compiled from approved match events once the tournament begins."
        />
      </div>
    );
  }

  return (
    <div className="space-y-12">
      <CategoryFilter basePath="/statistics" categories={categories} active={active} />
      <section aria-labelledby="player-leaders">
        <SectionHeading id="player-leaders" eyebrow="Players" title="Leaders" />
        <div className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          <StatLeaders title="Goals" lines={playerLines} value={(line) => line.goals} unit="goals" limit={10} />
          <StatLeaders title="7 m goals" lines={playerLines} value={(line) => line.sevenMetreGoals} unit="7-metre goals" limit={10} />
          <StatLeaders title="Assists" lines={playerLines} value={(line) => line.assists} unit="assists" limit={10} />
          <StatLeaders title="Saves" lines={playerLines} value={(line) => line.saves} unit="saves" limit={10} />
        </div>
      </section>
      {teamLines.length > 0 ? (
        <section aria-labelledby="team-stats">
          <SectionHeading id="team-stats" eyebrow="Teams" title="Attack & discipline" />
          <div className="mt-6">
            <TeamTable lines={teamLines} />
          </div>
        </section>
      ) : null}
    </div>
  );
}

export default function StatisticsPage({ searchParams }: PageProps<"/statistics">) {
  return (
    <>
      <PageHero
        eyebrow="Numbers"
        title="Statistics"
        description="Compiled from approved match events. Figures update after each result is approved."
      />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <Suspense fallback={<TableSkeleton />}>
          <Statistics searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
