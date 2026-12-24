import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/brand/logo-mark";
import { getSiteBranding } from "@/lib/tournament";
import { formatDateRange } from "@/lib/format";
import { DEFAULT_REGION, DEFAULT_SLOGAN, DEFAULT_TOURNAMENT_NAME } from "@/lib/branding/constants";

function HeroCopy({ name, slogan, region, dates }: { name: string; slogan: string; region: string; dates: string }) {
  return (
    <div className="relative z-10 max-w-3xl">
      <p className="font-display text-sm font-bold uppercase tracking-[0.3em] text-gold-400">{region}</p>
      <h1 className="mt-5 text-5xl font-extrabold uppercase leading-[0.92] text-cream sm:text-7xl">{name}</h1>
      <p className="mt-6 max-w-xl text-lg text-cream/80">{slogan}</p>
      <p className="mt-2 font-display text-xl font-semibold uppercase tracking-wide text-gold-200">{dates}</p>
      <div className="mt-10 flex flex-wrap gap-3">
        <Button asChild size="lg" className="h-12 bg-gold-500 px-6 font-display text-lg font-bold uppercase text-forest-950 hover:bg-gold-400">
          <Link href="/register">
            Register now <ArrowRight className="size-5" aria-hidden />
          </Link>
        </Button>
        <Button
          asChild
          size="lg"
          variant="outline"
          className="h-12 border-cream/30 bg-transparent px-6 font-display text-lg font-bold uppercase text-cream hover:bg-cream/10 hover:text-cream"
        >
          <Link href="/about">About the tournament</Link>
        </Button>
      </div>
    </div>
  );
}

async function LiveHeroCopy() {
  const branding = await getSiteBranding();
  return (
    <HeroCopy
      name={branding.name}
      slogan={branding.slogan}
      region={branding.region}
      dates={formatDateRange(branding.startDate, branding.endDate)}
    />
  );
}

export default function HomePage() {
  return (
    <section className="relative isolate overflow-hidden bg-forest-900">
      <div className="absolute inset-0 -z-10 pattern-sirigu" aria-hidden />
      <LogoMark className="pointer-events-none absolute -right-24 top-1/2 -z-10 size-[34rem] -translate-y-1/2 opacity-15" aria-hidden />
      <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 sm:py-32">
        <Suspense
          fallback={
            <HeroCopy name={DEFAULT_TOURNAMENT_NAME} slogan={DEFAULT_SLOGAN} region={DEFAULT_REGION} dates="Dates to be announced" />
          }
        >
          <LiveHeroCopy />
        </Suspense>
      </div>
      <div className="h-2 bg-gold-500 pattern-fugu" aria-hidden />
    </section>
  );
}
