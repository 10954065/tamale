import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { TournamentLogo } from "@/components/brand/tournament-logo";
import { getSiteBranding, type SiteBranding } from "@/lib/tournament";
import { DEFAULT_REGION, DEFAULT_SLOGAN, DEFAULT_TOURNAMENT_NAME } from "@/lib/branding/constants";

const COMPETITION_LINKS = [
  { href: "/fixtures", label: "Fixtures" },
  { href: "/results", label: "Results" },
  { href: "/standings", label: "Standings" },
  { href: "/statistics", label: "Statistics" },
  { href: "/teams", label: "Teams" },
  { href: "/players", label: "Players" },
];

const PARTICIPANT_LINKS = [
  { href: "/register/team", label: "Register a team" },
  { href: "/register/player", label: "Register as a player" },
  { href: "/register/coach", label: "Register as a coach" },
  { href: "/register/official", label: "Officials & media" },
  { href: "/registration/status", label: "Registration status" },
  { href: "/portal/login", label: "Participant portal" },
];

const ABOUT_LINKS = [
  { href: "/about", label: "About the tournament" },
  { href: "/news", label: "News" },
  { href: "/gallery", label: "Gallery" },
  { href: "/sponsors", label: "Sponsors" },
  { href: "/contact", label: "Contact" },
];

function FooterColumn({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <h2 className="font-display text-sm font-bold uppercase tracking-[0.2em] text-gold-400">{title}</h2>
      <ul className="mt-4 space-y-2.5">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="text-sm text-cream/75 transition-colors hover:text-cream">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SiteFooterView({ branding }: { branding: Pick<SiteBranding, "name" | "slogan" | "region" | "logoUrl" | "year" | "contactEmail" | "contactPhone" | "contactAddress" | "organiserName" | "socialLinks"> }) {
  const socials = Object.entries(branding.socialLinks);
  return (
    <footer className="no-print mt-auto bg-forest-950 text-cream">
      <div className="h-2 bg-gold-500 pattern-fugu" aria-hidden />
      <div className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 pattern-sirigu opacity-60" aria-hidden />
        <div className="relative mx-auto grid max-w-7xl gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-4">
              <TournamentLogo logoUrl={branding.logoUrl} name={branding.name} className="size-16" />
              <div>
                <p className="font-display text-2xl font-extrabold uppercase leading-none">{branding.name}</p>
                <p className="mt-1 text-sm text-gold-400">{branding.slogan}</p>
              </div>
            </div>
            <ul className="mt-8 space-y-3 text-sm text-cream/75">
              <li className="flex items-start gap-3">
                <MapPin className="mt-0.5 size-4 shrink-0 text-gold-400" aria-hidden />
                <span>{branding.contactAddress ?? branding.region}</span>
              </li>
              {branding.contactEmail ? (
                <li className="flex items-center gap-3">
                  <Mail className="size-4 shrink-0 text-gold-400" aria-hidden />
                  <a href={`mailto:${branding.contactEmail}`} className="hover:text-cream">
                    {branding.contactEmail}
                  </a>
                </li>
              ) : null}
              {branding.contactPhone ? (
                <li className="flex items-center gap-3">
                  <Phone className="size-4 shrink-0 text-gold-400" aria-hidden />
                  <a href={`tel:${branding.contactPhone.replace(/\s+/g, "")}`} className="hover:text-cream">
                    {branding.contactPhone}
                  </a>
                </li>
              ) : null}
            </ul>
            {socials.length > 0 ? (
              <ul className="mt-6 flex flex-wrap gap-2">
                {socials.map(([network, url]) => (
                  <li key={network}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex rounded-full border border-cream/20 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-cream/80 transition-colors hover:border-gold-400 hover:text-gold-400"
                    >
                      {network}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <FooterColumn title="Competition" links={COMPETITION_LINKS} />
          <FooterColumn title="Participants" links={PARTICIPANT_LINKS} />
          <FooterColumn title="Tournament" links={ABOUT_LINKS} />
        </div>
      </div>
      <div className="border-t border-cream/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-xs text-cream/55 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            {branding.year ? `© ${branding.year} ` : ""}
            {branding.organiserName ?? branding.name}. Organised in the {branding.region}.
          </p>
          <p>
            Participant data is processed in line with Ghana&apos;s Data Protection Act, 2012 (Act 843).{" "}
            <Link href="/about#privacy" className="underline underline-offset-4 hover:text-cream">
              Privacy notice
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}

export function SiteFooterFallback() {
  return (
    <SiteFooterView
      branding={{
        name: DEFAULT_TOURNAMENT_NAME,
        slogan: DEFAULT_SLOGAN,
        region: DEFAULT_REGION,
        logoUrl: null,
        year: null,
        contactEmail: null,
        contactPhone: null,
        contactAddress: null,
        organiserName: null,
        socialLinks: {},
      }}
    />
  );
}

export async function SiteFooter() {
  const branding = await getSiteBranding();
  return <SiteFooterView branding={branding} />;
}
