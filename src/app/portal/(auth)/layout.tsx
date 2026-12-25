import Link from "next/link";
import type { Metadata } from "next";
import { connection } from "next/server";
import { ArrowLeft, BadgeCheck, ClipboardCheck, Users } from "lucide-react";
import { TournamentLogo, Wordmark } from "@/components/brand/tournament-logo";
import { getSiteBranding } from "@/lib/tournament";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const HIGHLIGHTS = [
  { icon: Users, text: "Register your team, players and bench officials" },
  { icon: ClipboardCheck, text: "Upload documents and follow every review step" },
  { icon: BadgeCheck, text: "Receive QR-verified tournament accreditation" },
];

async function BrandPanel() {
  const branding = await getSiteBranding();
  return (
    <aside className="relative hidden overflow-hidden bg-forest-900 text-cream lg:flex lg:flex-col lg:justify-between">
      <div className="pointer-events-none absolute inset-0 pattern-sirigu" aria-hidden />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-4 pattern-fugu opacity-80" aria-hidden />
      <Link href="/" className="relative flex items-center gap-4 p-10">
        <TournamentLogo logoUrl={branding.logoUrl} name={branding.name} className="size-16" />
        <Wordmark name={branding.name} tone="light" />
      </Link>
      <div className="relative max-w-lg px-10">
        <p className="font-display text-sm font-bold uppercase tracking-[0.3em] text-gold-400">Participant portal</p>
        <p className="mt-4 font-display text-5xl font-extrabold uppercase leading-[0.92] xl:text-6xl">
          Register.
          <br />
          Get accredited.
          <br />
          <span className="text-gold-400">Take the court.</span>
        </p>
        <ul className="mt-10 space-y-4">
          {HIGHLIGHTS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-cream/85">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gold-500/15 text-gold-400 ring-1 ring-gold-500/30">
                <Icon className="size-4" aria-hidden />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </div>
      <p className="relative max-w-lg p-10 text-xs leading-relaxed text-cream/60">
        Personal information is processed under Ghana&apos;s Data Protection Act, 2012 (Act 843) and only used to run the
        tournament.{" "}
        <Link href="/privacy" className="font-semibold text-gold-400 underline-offset-4 hover:underline">
          Privacy notice
        </Link>
      </p>
    </aside>
  );
}

async function MobileHeader() {
  const branding = await getSiteBranding();
  return (
    <header className="relative overflow-hidden bg-forest-900 text-cream lg:hidden">
      <div className="pointer-events-none absolute inset-0 pattern-sirigu" aria-hidden />
      <div className="relative flex h-16 items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-3">
          <TournamentLogo logoUrl={branding.logoUrl} name={branding.name} className="size-10" />
          <span className="font-display text-lg font-bold uppercase tracking-wide">{branding.abbreviation}</span>
        </Link>
        <span className="font-display text-xs font-semibold uppercase tracking-[0.25em] text-gold-400">Portal</span>
      </div>
    </header>
  );
}

/**
 * Rendered per request. Portal pages get a nonce-based CSP from src/proxy.ts, and a
 * prerendered shell cannot carry a per-request nonce, so its scripts would be blocked.
 */
export const instant = false;

/** Sign-in, sign-up and password pages: brand panel beside a focused form column. */
export default async function AuthLayout({ children }: LayoutProps<"/portal">) {
  await connection();
  return (
    <div className="grid min-h-screen flex-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <BrandPanel />
      <div className="flex flex-col bg-cream-50">
        <MobileHeader />
        <div className="px-4 pt-5 sm:px-8 lg:px-12 lg:pt-8">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-charcoal-500 transition-colors hover:text-forest-800"
          >
            <ArrowLeft className="size-4" aria-hidden /> Back to the website
          </Link>
        </div>
        <main id="main-content" className="flex flex-1 items-start justify-center px-4 py-10 sm:px-8 lg:items-center lg:py-12">
          <div className="w-full max-w-md">{children}</div>
        </main>
      </div>
    </div>
  );
}
