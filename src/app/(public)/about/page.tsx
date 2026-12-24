import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MapPin } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { Paragraphs } from "@/components/public/prose";
import { SectionHeading } from "@/components/public/section-heading";
import { DataUnavailable } from "@/components/public/states";
import { Skeleton } from "@/components/ui/skeleton";
import { getAboutContent, getPublicEdition, type AboutContent } from "@/services/public/edition";

export const metadata: Metadata = {
  title: "About the tournament",
  description: "Background, vision, competition format, eligibility and rules.",
};

function Block({ id, eyebrow, title, text }: { id: string; eyebrow: string; title: string; text: string }) {
  if (!text) return null;
  return (
    <section aria-labelledby={id} className="scroll-mt-28">
      <SectionHeading id={id} eyebrow={eyebrow} title={title} />
      <Paragraphs text={text} className="mt-5 max-w-3xl" />
    </section>
  );
}

function VisionMission({ about }: { about: AboutContent }) {
  const items = [
    { label: "Vision", text: about.vision },
    { label: "Mission", text: about.mission },
  ].filter((item) => item.text);
  if (items.length === 0) return null;
  return (
    <section className="grid gap-4 md:grid-cols-2" aria-label="Vision and mission">
      {items.map((item) => (
        <div key={item.label} className="relative overflow-hidden rounded-xl bg-forest-900 p-8 text-cream">
          <div className="absolute inset-0 pattern-sirigu opacity-60" aria-hidden />
          <p className="relative font-display text-sm font-bold uppercase tracking-[0.3em] text-gold-400">{item.label}</p>
          <p className="relative mt-3 text-lg leading-relaxed">{item.text}</p>
        </div>
      ))}
    </section>
  );
}

function Objectives({ objectives }: { objectives: string[] }) {
  if (objectives.length === 0) return null;
  return (
    <section aria-labelledby="objectives">
      <SectionHeading id="objectives" eyebrow="What we work towards" title="Objectives" />
      <ol className="mt-6 grid gap-3 md:grid-cols-2">
        {objectives.map((objective, index) => (
          <li key={objective} className="flex gap-4 rounded-xl border border-sand-400/70 bg-white p-5">
            <span className="font-display text-3xl font-extrabold tabular-nums text-gold-500">{String(index + 1).padStart(2, "0")}</span>
            <span className="text-charcoal-700">{objective}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Venues({ venues }: { venues: { id: string; name: string; city: string | null; address: string | null }[] }) {
  if (venues.length === 0) return null;
  return (
    <section aria-labelledby="venues">
      <SectionHeading id="venues" eyebrow="Where we play" title="Venues" />
      <ul className="mt-6 grid gap-3 md:grid-cols-2">
        {venues.map((venue) => (
          <li key={venue.id} className="flex gap-3 rounded-xl border border-sand-400/70 bg-white p-5">
            <MapPin className="mt-0.5 size-5 shrink-0 text-gold-600" aria-hidden />
            <div>
              <p className="font-semibold text-forest-950">{venue.name}</p>
              <p className="text-sm text-charcoal-500">{[venue.address, venue.city].filter(Boolean).join(", ")}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function AboutBody() {
  const [about, edition] = await Promise.all([getAboutContent(), getPublicEdition()]);
  if (!about.ok) return <DataUnavailable what="Tournament information" />;
  const content = about.data;
  if (!content) return <p className="text-charcoal-500">Information about the tournament will be published soon.</p>;

  return (
    <div className="space-y-16">
      {content.introduction ? <p className="max-w-3xl text-xl font-medium leading-relaxed text-forest-900 sm:text-2xl">{content.introduction}</p> : null}
      <Block id="background" eyebrow="Our story" title="Background" text={content.background} />
      <VisionMission about={content} />
      <Objectives objectives={content.objectives} />
      <Block id="format" eyebrow="Competition" title="Format" text={content.format} />
      <Block id="eligibility" eyebrow="Who can take part" title="Eligibility" text={content.eligibility} />
      <Block id="rules" eyebrow="Regulations" title="Rules" text={content.rules} />
      <Block id="organisers" eyebrow="Who we are" title="Organisers" text={content.organisers} />
      {content.committee.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Organising committee">
          {content.committee.map((member) => (
            <li key={`${member.name}-${member.role}`} className="rounded-xl border border-sand-400/70 bg-white px-4 py-3">
              <p className="font-semibold text-forest-950">{member.name}</p>
              <p className="text-sm text-charcoal-500">{member.role}</p>
            </li>
          ))}
        </ul>
      ) : null}
      <Venues venues={edition.ok && edition.data ? edition.data.venues : []} />
      <p className="text-sm text-charcoal-500">
        How we handle personal information is explained in our{" "}
        <Link href="/privacy" className="font-semibold text-forest-800 underline decoration-gold-500 underline-offset-2">
          privacy notice
        </Link>
        .
      </p>
    </div>
  );
}

export default function AboutPage() {
  return (
    <>
      <PageHero eyebrow="The tournament" title="About" description="Handball from the heart of the North." />
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <Suspense
          fallback={
            <div className="space-y-4" aria-busy="true">
              <Skeleton className="h-8 w-2/3 bg-sand-300/70" />
              <Skeleton className="h-40 w-full bg-sand-300/70" />
            </div>
          }
        >
          <AboutBody />
        </Suspense>
      </div>
    </>
  );
}
