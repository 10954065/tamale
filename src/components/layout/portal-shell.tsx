import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { LogoMark } from "@/components/brand/logo-mark";
import { PortalNav } from "@/components/layout/portal-nav";
import { UserMenu } from "@/components/layout/user-menu";
import { PORTAL_NAV } from "@/components/layout/nav-config";
import { canAccessAdmin, type CurrentUser } from "@/lib/auth/session";

/** Participant & team-manager portal shell: calm, task-focused, mobile first. */
export function PortalShell({ user, children }: { user: CurrentUser; children: ReactNode }) {
  const isManager = user.managedTeamIds.length > 0;
  const items = PORTAL_NAV.filter((item) => !item.teamOnly || isManager);
  return (
    <div className="flex min-h-screen flex-col bg-cream-50">
      <header className="no-print relative overflow-hidden bg-forest-900 text-cream">
        <div className="pointer-events-none absolute inset-0 pattern-sirigu" aria-hidden />
        <div className="relative mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/portal/dashboard" className="flex items-center gap-3">
            <LogoMark className="size-10" />
            <span className="flex flex-col leading-none">
              <span className="font-display text-[0.65rem] font-semibold uppercase tracking-[0.25em] text-gold-400">Participant</span>
              <span className="font-display text-lg font-bold uppercase">Portal</span>
            </span>
          </Link>
          <UserMenu name={user.name} email={user.email} showAdminLink={canAccessAdmin(user)} tone="dark" />
        </div>
        <div className="relative mx-auto max-w-6xl px-2 sm:px-4">
          <Suspense fallback={<div className="h-11" />}>
            <PortalNav items={items} />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>
      <footer className="no-print border-t border-sand-300 py-6 text-center text-xs text-charcoal-500">
        Need help? <Link href="/contact" className="font-medium text-forest-800 underline-offset-4 hover:underline">Contact the organisers</Link>
      </footer>
    </div>
  );
}
