import type { Metadata } from "next";
import { Suspense } from "react";
import { Trophy } from "lucide-react";
import { CategoryFilter, pickCategory } from "@/components/public/category-filter";
import { PageHero } from "@/components/public/page-hero";
import { TableSkeleton } from "@/components/public/skeletons";
import { StandingsTable } from "@/components/public/standings-table";
import { DataUnavailable, EmptyState } from "@/components/public/states";
import { parseTieBreakers, TIE_BREAKER_LABELS } from "@/lib/competition/standings";
import { listPublicStandings } from "@/services/public/competition";
import { getPublicEdition } from "@/services/public/edition";

export const metadata: Metadata = {
  title: "Standings",
  description: "Group tables calculated from approved results, with the published tie-breaking rules.",
};

async function Tables({ searchParams }: Pick<PageProps<"/standings">, "searchParams">) {
  const [params, edition, standings] = await Promise.all([searchParams, getPublicEdition(), listPublicStandings()]);
  if (!standings.ok) return <DataUnavailable what="Standings" />;
  const categories = edition.ok && edition.data ? edition.data.categories : [];
  const active = pickCategory(params.category, categories);
  const tables = standings.data.filter((table) => !active || table.category.code === active);
  return (
    <div className="space-y-8">
      <CategoryFilter basePath="/standings" categories={categories} active={active} />
      {tables.length === 0 ? (
        <EmptyState
          icon={<Trophy className="size-6" aria-hidden />}
          title="No tables yet"
          description="Tables appear when the group stage starts and update as results are approved."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {tables.map((table) => (
            <StandingsTable key={`${table.stageId}-${table.groupName ?? "league"}`} table={table} />
          ))}
        </div>
      )}
    </div>
  );
}

async function Rules() {
  const edition = await getPublicEdition();
  if (!edition.ok || !edition.data) return null;
  const { points, tieBreakers } = edition.data;
  const order = ["POINTS" as const, ...parseTieBreakers(tieBreakers).filter((rule) => rule !== "POINTS")];
  return (
    <aside className="rounded-xl border border-sand-400/70 bg-cream-50 p-6">
      <h2 className="font-display text-lg font-extrabold uppercase text-forest-900">How tables are ranked</h2>
      <p className="mt-2 text-sm text-charcoal-500">
        Win {points.win} {points.win === 1 ? "point" : "points"} · Draw {points.draw} · Loss {points.loss}. Teams level on points are separated by:
      </p>
      <ol className="mt-4 space-y-1.5 text-sm">
        {order.map((rule, index) => (
          <li key={rule} className="flex gap-3">
            <span className="font-display font-bold tabular-nums text-gold-700">{index + 1}.</span>
            <span className="text-charcoal-700">{TIE_BREAKER_LABELS[rule]}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs text-charcoal-500">
        Head-to-head criteria compare only the matches between the teams still level. Highlighted positions advance to the next stage.
      </p>
    </aside>
  );
}

export default function StandingsPage({ searchParams }: PageProps<"/standings">) {
  return (
    <>
      <PageHero eyebrow="Group stage" title="Standings" description="Calculated automatically from approved results only." />
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Suspense fallback={<TableSkeleton />}>
          <Tables searchParams={searchParams} />
        </Suspense>
        <Suspense fallback={null}>
          <Rules />
        </Suspense>
      </div>
    </>
  );
}
