import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, Newspaper } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnnouncementList } from "@/components/public/announcement-bar";
import { NewsCard } from "@/components/public/news-card";
import { SectionHeading } from "@/components/public/section-heading";
import { SponsorLogo } from "@/components/public/sponsor-logo";
import { StatLeaders } from "@/components/public/stat-leaders";
import { DataUnavailable, EmptyState } from "@/components/public/states";
import { formatDateLong } from "@/lib/format";
import { getSiteBranding, registrationWindow, registrationWindowMessage } from "@/lib/tournament";
import { listPublicMatches } from "@/services/public/competition";
import { listActiveAnnouncements, listActiveSponsors, listPublishedNews } from "@/services/public/content";
import { listPlayerStatistics, listPublicTeams } from "@/services/public/teams";

export async function Announcements() {
  const announcements = await listActiveAnnouncements();
  return <AnnouncementList announcements={announcements} />;
}

/** Tournament numbers, counted from approved records only. Hidden until teams are approved. */
export async function NumbersBand() {
  const [teams, matches] = await Promise.all([listPublicTeams(), listPublicMatches()]);
  if (!teams.ok || !matches.ok || teams.data.length === 0) return null;
  const finals = matches.data.filter((match) => match.state === "FINAL" && match.score);
  const figures = [
    { label: "Teams", value: teams.data.length },
    { label: "Players", value: teams.data.reduce((sum, team) => sum + team.playerCount, 0) },
    { label: "Matches played", value: finals.length },
    { label: "Goals scored", value: finals.reduce((sum, match) => sum + match.score!.home + match.score!.away, 0) },
  ];
  return (
    <section aria-label="Tournament in numbers" className="relative isolate overflow-hidden bg-forest-800">
      <div className="absolute inset-0 -z-10 pattern-lattice opacity-60" aria-hidden />
      <dl className="mx-auto grid max-w-7xl grid-cols-2 gap-px px-4 sm:px-6 lg:grid-cols-4">
        {figures.map((figure) => (
          <div key={figure.label} className="px-2 py-10 text-center">
            <dd className="font-display text-5xl font-extrabold tabular-nums text-cream sm:text-6xl">{figure.value}</dd>
            <dt className="mt-1 font-display text-sm font-bold uppercase tracking-[0.25em] text-gold-400">{figure.label}</dt>
          </div>
        ))}
      </dl>
    </section>
  );
}

export async function TopScorers() {
  const stats = await listPlayerStatistics();
  if (!stats.ok) return <DataUnavailable what="Player statistics" />;
  return <StatLeaders title="Top scorers" lines={stats.data} value={(line) => line.goals} unit="goals" />;
}

export async function LatestNews() {
  const news = await listPublishedNews();
  if (!news.ok) return <DataUnavailable what="News" />;
  if (news.data.length === 0) {
    return <EmptyState icon={<Newspaper className="size-6" aria-hidden />} title="No news yet" description="Official updates from the organisers will appear here." />;
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {news.data.slice(0, 2).map((article) => (
        <NewsCard key={article.id} article={article} />
      ))}
    </div>
  );
}

const WINDOW_COPY = {
  OPEN: { title: "Registration is open", cta: "Start registration" },
  NOT_OPEN: { title: "Registration opens soon", cta: "How registration works" },
  CLOSED: { title: "Registration has closed", cta: "Check registration status" },
  NOT_CONFIGURED: { title: "Registration dates to be announced", cta: "How registration works" },
} as const;

/** Call to action that follows the configured registration window. */
export async function RegistrationCallout() {
  await connection();
  const branding = await getSiteBranding();
  const state = registrationWindow(branding.registrationOpensAt, branding.registrationClosesAt, new Date());
  const copy = WINDOW_COPY[state];
  const detail = registrationWindowMessage(state, branding.registrationOpensAt, branding.registrationClosesAt, formatDateLong);
  return (
    <section className="relative isolate overflow-hidden rounded-2xl bg-forest-900 px-6 py-12 text-cream sm:px-12">
      <div className="absolute inset-0 -z-10 pattern-sirigu" aria-hidden />
      <div className="absolute inset-y-0 right-0 -z-10 w-2 bg-gold-500 pattern-fugu" aria-hidden />
      <div className="flex flex-wrap items-center justify-between gap-6">
        <div className="max-w-xl">
          <p className="font-display text-xs font-bold uppercase tracking-[0.3em] text-gold-400">Teams · Players · Officials</p>
          <h2 className="mt-2 text-3xl font-extrabold uppercase leading-none sm:text-4xl">{copy.title}</h2>
          <p className="mt-3 text-cream/75">{detail}</p>
        </div>
        <Button asChild size="lg" className="h-12 bg-gold-500 px-6 font-display text-lg font-bold uppercase text-forest-950 hover:bg-gold-400">
          <Link href={state === "CLOSED" ? "/registration/status" : "/register"}>
            {copy.cta} <ArrowRight className="size-5" aria-hidden />
          </Link>
        </Button>
      </div>
    </section>
  );
}

export async function SponsorStrip() {
  const sponsors = await listActiveSponsors();
  if (!sponsors.ok) return null;
  const featured = sponsors.data.filter((sponsor) => sponsor.areas.includes("HOMEPAGE"));
  if (featured.length === 0) return null;
  return (
    <section aria-labelledby="partners-heading" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
      <SectionHeading id="partners-heading" eyebrow="With thanks to" title="Partners & sponsors" action={{ href: "/sponsors", label: "All partners" }} />
      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {featured.map((sponsor) => (
          <SponsorLogo key={sponsor.id} sponsor={sponsor} />
        ))}
      </div>
    </section>
  );
}
