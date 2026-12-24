import Link from "next/link";
import { CalendarDays, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TournamentLogo, Wordmark } from "@/components/brand/tournament-logo";
import { SiteNavLinks, SiteMobileMenu } from "@/components/layout/site-nav";
import { canAccessAdmin, getCurrentUser } from "@/lib/auth/session";
import { getSiteBranding } from "@/lib/tournament";
import { formatDateRange } from "@/lib/format";
import { DEFAULT_REGION, DEFAULT_TOURNAMENT_NAME } from "@/lib/branding/constants";

interface SiteHeaderViewProps {
  name: string;
  logoUrl: string | null;
  region: string;
  dateLabel: string | null;
  account: { label: string; href: string } | null;
  /** When false, renders without client-side active-link detection (static fallback). */
  interactive: boolean;
}

export function SiteHeaderView({ name, logoUrl, region, dateLabel, account, interactive }: SiteHeaderViewProps) {
  return (
    <header className="no-print sticky top-0 z-40">
      <div className="bg-forest-900 text-cream">
        <div className="mx-auto flex h-9 max-w-7xl items-center justify-between gap-4 px-4 text-xs sm:px-6">
          <p className="flex items-center gap-4 truncate font-medium tracking-wide text-cream/80">
            <span className="flex items-center gap-1.5">
              <MapPin className="size-3.5 text-gold-400" aria-hidden />
              {region}
            </span>
            {dateLabel ? (
              <span className="hidden items-center gap-1.5 sm:flex">
                <CalendarDays className="size-3.5 text-gold-400" aria-hidden />
                {dateLabel}
              </span>
            ) : null}
          </p>
          <nav aria-label="Participant links" className="flex shrink-0 items-center gap-4 font-semibold uppercase tracking-wider">
            <Link href="/registration/status" className="hidden text-cream/80 transition-colors hover:text-gold-400 sm:inline">
              Check status
            </Link>
            <Link href="/contact" className="hidden text-cream/80 transition-colors hover:text-gold-400 md:inline">
              Contact
            </Link>
            <Link href={account?.href ?? "/portal/login"} className="text-gold-400 transition-colors hover:text-gold-200">
              {account?.label ?? "Sign in"}
            </Link>
          </nav>
        </div>
      </div>
      <div className="border-b border-sand-400/60 bg-cream/95 backdrop-blur supports-[backdrop-filter]:bg-cream/85">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3" aria-label={`${name} home`}>
            <TournamentLogo logoUrl={logoUrl} name={name} className="size-11 shrink-0" />
            <Wordmark name={name} className="hidden sm:flex" />
          </Link>
          <SiteNavLinks interactive={interactive} />
          <div className="flex items-center gap-2">
            <Button asChild className="hidden bg-gold-500 font-display text-base font-bold uppercase tracking-wide text-forest-950 hover:bg-gold-400 sm:inline-flex">
              <Link href="/register">Register</Link>
            </Button>
            <SiteMobileMenu interactive={interactive} accountHref={account?.href ?? "/portal/login"} accountLabel={account?.label ?? "Sign in"} />
          </div>
        </div>
      </div>
    </header>
  );
}

export function SiteHeaderFallback() {
  return (
    <SiteHeaderView
      name={DEFAULT_TOURNAMENT_NAME}
      logoUrl={null}
      region={DEFAULT_REGION}
      dateLabel={null}
      account={null}
      interactive={false}
    />
  );
}

/** Public site header with live branding and account awareness. Render inside <Suspense>. */
export async function SiteHeader() {
  const [branding, user] = await Promise.all([getSiteBranding(), getCurrentUser()]);
  const account = user
    ? { label: canAccessAdmin(user) ? "Admin" : "My portal", href: canAccessAdmin(user) ? "/admin" : "/portal/dashboard" }
    : null;
  const dateLabel = branding.startDate || branding.endDate ? formatDateRange(branding.startDate, branding.endDate) : null;
  return (
    <SiteHeaderView
      name={branding.name}
      logoUrl={branding.logoUrl}
      region={branding.region}
      dateLabel={dateLabel}
      account={account}
      interactive
    />
  );
}
