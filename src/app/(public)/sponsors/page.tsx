import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Handshake } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { SponsorLogo } from "@/components/public/sponsor-logo";
import { CardGridSkeleton } from "@/components/public/skeletons";
import { DataUnavailable, EmptyState } from "@/components/public/states";
import { humanize } from "@/lib/format";
import { listActiveSponsors } from "@/services/public/content";
import type { PublicSponsor } from "@/services/public/types";

export const metadata: Metadata = {
  title: "Sponsors & partners",
  description: "The organisations supporting the tournament.",
};

const TIER_HEADINGS: Partial<Record<PublicSponsor["tier"], string>> = {
  HEADLINE: "Headline sponsor",
  MEDIA_PARTNER: "Media partners",
  SUPPORTER: "Supporters",
  PARTNER: "Partners",
};

async function SponsorTiers() {
  const sponsors = await listActiveSponsors();
  if (!sponsors.ok) return <DataUnavailable what="The sponsor list" />;
  if (sponsors.data.length === 0) {
    return (
      <EmptyState
        icon={<Handshake className="size-6" aria-hidden />}
        title="Partnership opportunities"
        description="Our sponsors will be announced soon. Organisations interested in supporting the tournament are welcome to contact the organisers."
        action={{ href: "/contact", label: "Contact the organisers" }}
      />
    );
  }
  const tiers = [...new Set(sponsors.data.map((sponsor) => sponsor.tier))];
  return (
    <div className="space-y-14">
      {tiers.map((tier) => {
        const members = sponsors.data.filter((sponsor) => sponsor.tier === tier);
        const headline = tier === "HEADLINE";
        return (
          <section key={tier} aria-labelledby={`tier-${tier}`}>
            <h2 id={`tier-${tier}`} className="flex items-center gap-3 font-display text-xl font-extrabold uppercase text-forest-900">
              <span className="h-5 w-1.5 rounded-full bg-gold-500" aria-hidden />
              {TIER_HEADINGS[tier] ?? `${humanize(tier)} sponsors`}
            </h2>
            <div className={headline ? "mt-6 grid gap-6 md:grid-cols-2" : "mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4"}>
              {members.map((sponsor) => (
                <div key={sponsor.id}>
                  <SponsorLogo sponsor={sponsor} className={headline ? "h-36" : undefined} />
                  {sponsor.description && headline ? <p className="mt-3 text-sm text-charcoal-700">{sponsor.description}</p> : null}
                </div>
              ))}
            </div>
          </section>
        );
      })}
      <p className="text-sm text-charcoal-500">
        Interested in supporting handball in the North?{" "}
        <Link href="/contact" className="font-semibold text-forest-800 underline decoration-gold-500 underline-offset-2">
          Contact the organisers
        </Link>
        .
      </p>
    </div>
  );
}

export default function SponsorsPage() {
  return (
    <>
      <PageHero eyebrow="With thanks to" title="Sponsors & partners" description="The organisations that make the tournament possible." />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <Suspense fallback={<CardGridSkeleton count={4} />}>
          <SponsorTiers />
        </Suspense>
      </div>
    </>
  );
}
