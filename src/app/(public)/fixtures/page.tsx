import type { Metadata } from "next";
import { Suspense } from "react";
import { CalendarClock } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { MatchListSection } from "@/components/public/match-list-section";
import { CardGridSkeleton } from "@/components/public/skeletons";
import type { PublicMatch } from "@/services/public/types";

export const metadata: Metadata = {
  title: "Fixtures",
  description: "Match schedule, venues and throw-off times for every category.",
};

const isUpcoming = (match: PublicMatch) => match.state !== "FINAL";

export default function FixturesPage({ searchParams }: PageProps<"/fixtures">) {
  return (
    <>
      <PageHero
        eyebrow="Schedule"
        title="Fixtures"
        description="Every scheduled match, live game and pending result. Times are local (GMT)."
      />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <Suspense fallback={<CardGridSkeleton />}>
          <MatchListSection
            searchParams={searchParams}
            basePath="/fixtures"
            include={isUpcoming}
            order="asc"
            empty={{
              icon: <CalendarClock className="size-6" aria-hidden />,
              title: "No fixtures published",
              description: "The schedule appears here once the technical committee publishes it.",
            }}
          />
        </Suspense>
      </div>
    </>
  );
}
