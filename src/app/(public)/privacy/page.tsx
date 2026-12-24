import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { EyeOff, ShieldCheck } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { Paragraphs } from "@/components/public/prose";
import { SectionHeading } from "@/components/public/section-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { getSiteBranding } from "@/lib/tournament";
import { getAboutContent } from "@/services/public/edition";

export const metadata: Metadata = {
  title: "Privacy notice",
  description: "How participant information is collected, used and protected under Ghana's Data Protection Act, 2012 (Act 843).",
};

const PUBLISHED = [
  "Team names, districts and team logos",
  "Approved players' names, shirt numbers and playing positions (when rosters are published)",
  "Match results, match events and statistics",
  "Photographs, only where the person has given separate media consent",
];

const NEVER_PUBLISHED = [
  "Ghana Card, passport or other identification numbers",
  "Dates of birth",
  "Phone numbers and email addresses",
  "Emergency contacts and medical information",
  "Uploaded identification and supporting documents",
];

const RIGHTS = [
  "Ask what personal information we hold about you and receive a copy of it.",
  "Ask us to correct information that is inaccurate or incomplete.",
  "Ask us to delete information we no longer need, subject to tournament record-keeping obligations.",
  "Withdraw media consent at any time; your photograph is then removed from public pages.",
  "Complain to the Data Protection Commission of Ghana if you believe your information has been mishandled.",
];

async function PrivacyText() {
  const [about, branding] = await Promise.all([getAboutContent(), getSiteBranding()]);
  const text = about.ok && about.data?.privacy ? about.data.privacy : null;
  const controller = branding.organiserName ?? "The tournament organising committee";
  return (
    <div className="space-y-6">
      {text ? <Paragraphs text={text} className="max-w-3xl text-lg" /> : null}
      <p className="max-w-3xl text-charcoal-700">
        <strong className="text-forest-950">{controller}</strong> is responsible for the personal information collected through this platform.
        {branding.contactEmail ? (
          <>
            {" "}
            Requests about your information can be sent to{" "}
            <a href={`mailto:${branding.contactEmail}`} className="font-semibold text-forest-800 underline decoration-gold-500 underline-offset-2">
              {branding.contactEmail}
            </a>
            .
          </>
        ) : (
          " Requests about your information can be made through the contact page."
        )}
      </p>
    </div>
  );
}

function List({ items, icon, className }: { items: string[]; icon: ReactNode; className?: string }) {
  return (
    <ul className="mt-5 space-y-2.5">
      {items.map((item) => (
        <li key={item} className={`flex gap-3 ${className ?? "text-charcoal-700"}`}>
          <span className="mt-0.5 shrink-0">{icon}</span>
          {item}
        </li>
      ))}
    </ul>
  );
}

export default function PrivacyPage() {
  return (
    <>
      <PageHero eyebrow="Data protection" title="Privacy notice" description="Your information, handled in line with the Data Protection Act, 2012 (Act 843)." />
      <div className="mx-auto max-w-7xl space-y-16 px-4 py-14 sm:px-6">
        <Suspense fallback={<Skeleton className="h-40 w-full bg-sand-300/70" />}>
          <PrivacyText />
        </Suspense>

        <div className="grid gap-6 md:grid-cols-2">
          <section aria-labelledby="published-heading" className="rounded-xl border border-sand-400/70 bg-white p-6">
            <h2 id="published-heading" className="font-display text-xl font-extrabold uppercase text-forest-900">
              What may appear publicly
            </h2>
            <List items={PUBLISHED} icon={<ShieldCheck className="size-5 text-forest-700" aria-hidden />} />
          </section>
          <section aria-labelledby="private-heading" className="rounded-xl border border-forest-800 bg-forest-900 p-6 text-cream">
            <h2 id="private-heading" className="font-display text-xl font-extrabold uppercase text-gold-400">
              What is never published
            </h2>
            <List items={NEVER_PUBLISHED} icon={<EyeOff className="size-5 text-gold-400" aria-hidden />} className="text-cream/85" />
          </section>
        </div>

        <section aria-labelledby="rights-heading">
          <SectionHeading id="rights-heading" eyebrow="Act 843" title="Your rights" />
          <ol className="mt-6 grid gap-3 md:grid-cols-2">
            {RIGHTS.map((right, index) => (
              <li key={right} className="flex gap-4 rounded-xl border border-sand-400/70 bg-white p-5">
                <span className="font-display text-2xl font-extrabold tabular-nums text-gold-500">{index + 1}</span>
                <span className="text-charcoal-700">{right}</span>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="security-heading">
          <SectionHeading id="security-heading" eyebrow="Safeguards" title="How we protect it" />
          <p className="mt-5 max-w-3xl leading-relaxed text-charcoal-700">
            Access to personal information is limited to officials whose role requires it, and access to sensitive records is logged. Documents
            are kept in private storage and are never served from public links. Accreditation badges carry a QR code that confirms a badge is
            valid without revealing personal details.
          </p>
        </section>
      </div>
    </>
  );
}
