import type { Metadata } from "next";
import { Suspense } from "react";
import { Lock, UserRound } from "lucide-react";
import { CategoryFilter, pickCategory } from "@/components/public/category-filter";
import { PageHero } from "@/components/public/page-hero";
import { PlayerCard } from "@/components/public/player-card";
import { CardGridSkeleton } from "@/components/public/skeletons";
import { DataUnavailable, EmptyState } from "@/components/public/states";
import { getPublicEdition } from "@/services/public/edition";
import { listPublicPlayers } from "@/services/public/teams";

export const metadata: Metadata = {
  title: "Players",
  description: "Approved players by team and category.",
};

async function PlayerDirectory({ searchParams }: Pick<PageProps<"/players">, "searchParams">) {
  const [params, edition, directory] = await Promise.all([searchParams, getPublicEdition(), listPublicPlayers()]);
  if (!directory.ok) return <DataUnavailable what="The player directory" />;
  if (!directory.data.rosterPublic) {
    return (
      <EmptyState
        icon={<Lock className="size-6" aria-hidden />}
        title="Player lists are not public"
        description="The organisers have chosen not to publish rosters for this edition."
      />
    );
  }
  const categories = edition.ok && edition.data ? edition.data.categories : [];
  const active = pickCategory(params.category, categories);
  const players = directory.data.players.filter((player) => !active || player.category?.code === active);
  return (
    <div className="space-y-8">
      <CategoryFilter basePath="/players" categories={categories} active={active} />
      {players.length === 0 ? (
        <EmptyState
          icon={<UserRound className="size-6" aria-hidden />}
          title="No approved players yet"
          description="Players are listed once their team and registration are approved."
        />
      ) : (
        <>
          <p className="text-sm text-charcoal-500">
            {players.length} approved {players.length === 1 ? "player" : "players"}. Photographs are shown only with the player&apos;s media consent.
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {players.map((player) => (
              <PlayerCard key={player.id} player={player} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default function PlayersPage({ searchParams }: PageProps<"/players">) {
  return (
    <>
      <PageHero eyebrow="Competitors" title="Players" description="Every approved player, by category." />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <Suspense fallback={<CardGridSkeleton />}>
          <PlayerDirectory searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
