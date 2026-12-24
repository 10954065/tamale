import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { ExternalLink, Mail, MapPin, Phone } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { SectionHeading } from "@/components/public/section-heading";
import { EmptyState } from "@/components/public/states";
import { Skeleton } from "@/components/ui/skeleton";
import { humanize } from "@/lib/format";
import { getSiteBranding, type SiteBranding } from "@/lib/tournament";
import { getPublicEdition } from "@/services/public/edition";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact the tournament organisers.",
};

const isWebUrl = (value: string | null): value is string => Boolean(value && /^https?:\/\//.test(value));

function ContactCard({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-4 rounded-xl border border-sand-400/70 bg-white p-6">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-forest-800 text-gold-400">{icon}</span>
      <div className="min-w-0">
        <p className="font-display text-xs font-bold uppercase tracking-[0.25em] text-gold-700">{label}</p>
        <div className="mt-1 break-words text-lg font-semibold text-forest-950">{children}</div>
      </div>
    </div>
  );
}

function OrganiserContacts({ branding }: { branding: SiteBranding }) {
  const { contactEmail, contactPhone, contactAddress } = branding;
  if (!contactEmail && !contactPhone && !contactAddress) {
    return <EmptyState title="Contact details coming soon" description="The organising committee will publish its contact details here." />;
  }
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {contactEmail ? (
        <ContactCard icon={<Mail className="size-5" aria-hidden />} label="Email">
          <a href={`mailto:${contactEmail}`} className="hover:text-gold-700">
            {contactEmail}
          </a>
        </ContactCard>
      ) : null}
      {contactPhone ? (
        <ContactCard icon={<Phone className="size-5" aria-hidden />} label="Phone">
          <a href={`tel:${contactPhone.replace(/[^\d+]/g, "")}`} className="hover:text-gold-700">
            {contactPhone}
          </a>
        </ContactCard>
      ) : null}
      {contactAddress ? (
        <ContactCard icon={<MapPin className="size-5" aria-hidden />} label="Secretariat">
          <span className="whitespace-pre-line">{contactAddress}</span>
        </ContactCard>
      ) : null}
    </div>
  );
}

async function ContactDetails() {
  const [branding, edition] = await Promise.all([getSiteBranding(), getPublicEdition()]);
  const venues = edition.ok && edition.data ? edition.data.venues : [];
  const social = Object.entries(branding.socialLinks);

  return (
    <div className="space-y-14">
      <OrganiserContacts branding={branding} />
      {social.length > 0 ? (
        <section aria-labelledby="social-heading">
          <SectionHeading id="social-heading" eyebrow="Follow along" title="Social media" />
          <ul className="mt-6 flex flex-wrap gap-3">
            {social.map(([network, url]) => (
              <li key={network}>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-sand-500/70 bg-cream-50 px-4 py-2 font-display text-sm font-bold uppercase tracking-wide text-forest-900 hover:border-forest-700 hover:bg-forest-50"
                >
                  {humanize(network)} <ExternalLink className="size-3.5" aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {venues.length > 0 ? (
        <section aria-labelledby="venues-heading">
          <SectionHeading id="venues-heading" eyebrow="Getting there" title="Venues" />
          <ul className="mt-6 grid gap-3 md:grid-cols-2">
            {venues.map((venue) => (
              <li key={venue.id} className="rounded-xl border border-sand-400/70 bg-white p-5">
                <p className="font-semibold text-forest-950">{venue.name}</p>
                <p className="text-sm text-charcoal-500">{[venue.address, venue.city].filter(Boolean).join(", ")}</p>
                {isWebUrl(venue.mapUrl) ? (
                  <a
                    href={venue.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-forest-800 hover:text-gold-700"
                  >
                    Open map <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

export default function ContactPage() {
  return (
    <>
      <PageHero
        eyebrow="Get in touch"
        title="Contact"
        description="Questions about registration, accreditation, media access or partnerships? Reach the organising committee."
      />
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <Suspense fallback={<Skeleton className="h-32 w-full bg-sand-300/70" />}>
          <ContactDetails />
        </Suspense>
      </div>
    </>
  );
}
