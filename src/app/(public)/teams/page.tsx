import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Users } from "lucide-react";
import { CategoryFilter, pickCategory } from "@/components/public/category-filter";
import { PageHero } from "@/components/public/page-hero";
import { CardGridSkeleton } from "@/components/public/skeletons";
import { DataUnavailable, EmptyState } from "@/components/public/states";
import { TeamCrest } from "@/components/public/team-crest";
import { pluralize } from "@/lib/format";
import { getPublicEdition } from "@/services/public/edition";
import { listPublicTeams, type PublicTeamSummary } from "@/services/public/teams";

export const metadata: Metadata = {
  title: "Teams",
  description: "Approved teams competing in each category.",
};

function TeamTile({ team }: { team: PublicTeamSummary }) {
  return (
    <Link
      href={`/teams/${team.slug}`}
      className="group relative flex items-center gap-4 overflow-hidden rounded-xl border border-sand-400/70 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-forest-300 hover:shadow-lg hover:shadow-forest-900/10 focus-visible:ring-2 focus-visible:ring-gold-500"
    >
      <span className="absolute inset-y-0 left-0 w-1 bg-gold-500 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
      <TeamCrest name={team.name} logoUrl={team.logoUrl} size="lg" />
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-wider text-gold-700">{team.category.name}</p>
        <h2 className="mt-0.5 truncate font-display text-xl font-extrabold uppercase leading-tight text-forest-950">{team.name}</h2>
        <p className="mt-1 truncate text-sm text-charcoal-500">
          {team.institution ? `${team.institution} · ` : ""}
          {team.district}
          {team.playerCount > 0 ? ` · ${pluralize(team.playerCount, "player")}` : ""}
        </p>
      </div>
    </Link>
  );
}

async function TeamDirectory({ searchParams }: Pick<PageProps<"/teams">, "searchParams">) {
  const [params, edition, teams] = await Promise.all([searchParams, getPublicEdition(), listPublicTeams()]);
  if (!teams.ok) return <DataUnavailable what="The team list" />;
  const categories = edition.ok && edition.data ? edition.data.categories : [];
  const active = pickCategory(params.category, categories);
  const shown = teams.data.filter((team) => !active || team.category.code === active);
  return (
    <div className="space-y-8">
      <CategoryFilter basePath="/teams" categories={categories} active={active} />
      {shown.length === 0 ? (
        <EmptyState
          icon={<Users className="size-6" aria-hidden />}
          title="No approved teams yet"
          description="Teams are listed here once the organisers approve their registration."
          action={{ href: "/register", label: "Register a team" }}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((team) => (
            <TeamTile key={team.id} team={team} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function TeamsPage({ searchParams }: PageProps<"/teams">) {
  return (
    <>
      <PageHero eyebrow="Competitors" title="Teams" description="Clubs, schools and institutions approved to compete this edition." />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <Suspense fallback={<CardGridSkeleton />}>
          <TeamDirectory searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
