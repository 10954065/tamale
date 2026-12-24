import Link from "next/link";
import { ArrowRight, CalendarDays, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CourtLines } from "@/components/brand/court-lines";
import { LogoMark } from "@/components/brand/logo-mark";
import { Countdown } from "@/components/public/countdown";
import { formatDateRange } from "@/lib/format";
import { getSiteBranding } from "@/lib/tournament";
import { DEFAULT_REGION, DEFAULT_SLOGAN, DEFAULT_TOURNAMENT_NAME } from "@/lib/branding/constants";

interface HeroContent {
  name: string;
  slogan: string;
  region: string;
  dates: string | null;
  startsAt: string | null;
}

function HeroView({ name, slogan, region, dates, startsAt }: HeroContent) {
  return (
    <div className="relative z-10 grid items-end gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="max-w-3xl">
        <p className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-[0.3em] text-gold-400">
          <MapPin className="size-4" aria-hidden />
          {region}
        </p>
        <h1 className="mt-5 text-5xl font-extrabold uppercase leading-[0.9] text-cream sm:text-7xl lg:text-8xl">{name}</h1>
        <p className="mt-6 max-w-xl text-lg text-cream/80 sm:text-xl">{slogan}</p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Button asChild size="lg" className="h-12 bg-gold-500 px-6 font-display text-lg font-bold uppercase text-forest-950 hover:bg-gold-400">
            <Link href="/register">
              Registration <ArrowRight className="size-5" aria-hidden />
            </Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="outline"
            className="h-12 border-cream/30 bg-transparent px-6 font-display text-lg font-bold uppercase text-cream hover:bg-cream/10 hover:text-cream"
          >
            <Link href="/fixtures">Fixtures &amp; results</Link>
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border border-cream/15 bg-forest-950/40 p-5 backdrop-blur-sm">
        <p className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-wide text-gold-200">
          <CalendarDays className="size-5 text-gold-400" aria-hidden />
          {dates ?? "Dates to be announced"}
        </p>
        {startsAt ? (
          <div className="mt-5">
            <Countdown target={startsAt} label="Throw-off in" />
          </div>
        ) : null}
        <Link
          href="/standings"
          className="mt-5 flex items-center justify-between border-t border-cream/15 pt-4 font-display text-sm font-bold uppercase tracking-wider text-cream/80 transition-colors hover:text-gold-400"
        >
          Standings &amp; match centre
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}

async function LiveHero() {
  const branding = await getSiteBranding();
  const dates = branding.startDate && branding.endDate ? formatDateRange(branding.startDate, branding.endDate) : null;
  return (
    <HeroView
      name={branding.name}
      slogan={branding.slogan}
      region={branding.region}
      dates={dates}
      startsAt={branding.startDate?.toISOString() ?? null}
    />
  );
}

export function HomeHero({ fallback }: { fallback?: boolean }) {
  return (
    <section className="relative isolate overflow-hidden bg-forest-900">
      <div className="absolute inset-0 -z-10 pattern-sirigu" aria-hidden />
      <CourtLines className="pointer-events-none absolute -bottom-24 left-1/2 -z-10 w-[64rem] max-w-none -translate-x-1/2 text-gold-400/10" />
      <LogoMark className="pointer-events-none absolute -right-28 -top-16 -z-10 size-[30rem] opacity-10" aria-hidden />
      <div className="mx-auto max-w-7xl px-4 pb-16 pt-20 sm:px-6 sm:pb-20 sm:pt-28">
        {fallback ? (
          <HeroView name={DEFAULT_TOURNAMENT_NAME} slogan={DEFAULT_SLOGAN} region={DEFAULT_REGION} dates={null} startsAt={null} />
        ) : (
          <LiveHero />
        )}
      </div>
      <div className="h-2 bg-gold-500 pattern-fugu" aria-hidden />
    </section>
  );
}
