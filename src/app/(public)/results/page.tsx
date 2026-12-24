import type { Metadata } from "next";
import { Suspense } from "react";
import { Trophy } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { MatchListSection } from "@/components/public/match-list-section";
import { CardGridSkeleton } from "@/components/public/skeletons";
import type { PublicMatch } from "@/services/public/types";

export const metadata: Metadata = {
  title: "Results",
  description: "Approved match results with half-time scores.",
};

const isFinal = (match: PublicMatch) => match.state === "FINAL";

export default function ResultsPage({ searchParams }: PageProps<"/results">) {
  return (
    <>
      <PageHero
        eyebrow="Approved results"
        title="Results"
        description="Results are published once the match officials' score sheet has been approved."
      />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <Suspense fallback={<CardGridSkeleton />}>
          <MatchListSection
            searchParams={searchParams}
            basePath="/results"
            include={isFinal}
            order="desc"
            empty={{
              icon: <Trophy className="size-6" aria-hidden />,
              title: "No results yet",
              description: "Approved results appear here after each match.",
            }}
          />
        </Suspense>
      </div>
    </>
  );
}
