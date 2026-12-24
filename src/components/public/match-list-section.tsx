import type { ReactNode } from "react";
import { CategoryFilter, pickCategory } from "@/components/public/category-filter";
import { MatchDayList } from "@/components/public/match-day-list";
import { DataUnavailable, EmptyState } from "@/components/public/states";
import { listPublicMatches } from "@/services/public/competition";
import { getPublicEdition } from "@/services/public/edition";
import type { PublicMatch } from "@/services/public/types";

interface MatchListSectionProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  basePath: string;
  include: (match: PublicMatch) => boolean;
  order: "asc" | "desc";
  empty: { title: string; description: ReactNode; icon?: ReactNode };
}

/** Category-filterable list of matches grouped by day (fixtures, results). */
export async function MatchListSection({ searchParams, basePath, include, order, empty }: MatchListSectionProps) {
  const [params, edition, matches] = await Promise.all([searchParams, getPublicEdition(), listPublicMatches()]);
  if (!matches.ok) return <DataUnavailable what="The match list" />;
  const categories = edition.ok && edition.data ? edition.data.categories : [];
  const active = pickCategory(params.category, categories);
  const shown = matches.data.filter((match) => include(match) && (!active || match.category.code === active));

  return (
    <div className="space-y-8">
      <CategoryFilter basePath={basePath} categories={categories} active={active} />
      {shown.length === 0 ? <EmptyState {...empty} /> : <MatchDayList matches={shown} order={order} />}
    </div>
  );
}
