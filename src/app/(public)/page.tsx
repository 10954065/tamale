import { Suspense } from "react";
import { SectionHeading } from "@/components/public/section-heading";
import { CardGridSkeleton, TableSkeleton } from "@/components/public/skeletons";
import { HomeHero } from "./_home/hero";
import { MatchDay, RecentResults, StandingsSnapshot } from "./_home/competition-sections";
import {
  Announcements,
  LatestNews,
  NumbersBand,
  RegistrationCallout,
  SponsorStrip,
  TopScorers,
} from "./_home/community-sections";

export default function HomePage() {
  return (
    <>
      <Suspense fallback={<HomeHero fallback />}>
        <HomeHero />
      </Suspense>

      <Suspense fallback={null}>
        <Announcements />
      </Suspense>

      <section aria-labelledby="match-day-heading" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <SectionHeading id="match-day-heading" eyebrow="Match centre" title="Live & upcoming" action={{ href: "/fixtures", label: "Full schedule" }} />
        <div className="mt-8">
          <Suspense fallback={<CardGridSkeleton count={3} />}>
            <MatchDay />
          </Suspense>
        </div>
      </section>

      <Suspense fallback={null}>
        <NumbersBand />
      </Suspense>

      <section className="bg-sand-200/60">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2">
          <Suspense fallback={<CardGridSkeleton count={2} className="lg:grid-cols-1" />}>
            <RecentResults />
          </Suspense>
          <Suspense fallback={<TableSkeleton />}>
            <StandingsSnapshot />
          </Suspense>
        </div>
      </section>

      <section aria-labelledby="news-heading" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div>
            <SectionHeading id="news-heading" eyebrow="From the organisers" title="Latest news" action={{ href: "/news", label: "All news" }} />
            <div className="mt-8">
              <Suspense fallback={<CardGridSkeleton count={2} className="lg:grid-cols-2" />}>
                <LatestNews />
              </Suspense>
            </div>
          </div>
          <div>
            <SectionHeading eyebrow="Statistics" title="Leaders" action={{ href: "/statistics", label: "All stats" }} />
            <div className="mt-8">
              <Suspense fallback={<TableSkeleton rows={5} />}>
                <TopScorers />
              </Suspense>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Suspense fallback={null}>
          <RegistrationCallout />
        </Suspense>
      </div>

      <Suspense fallback={<div className="h-16" />}>
        <SponsorStrip />
      </Suspense>
    </>
  );
}
