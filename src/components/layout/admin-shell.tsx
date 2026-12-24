import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { LogoMark } from "@/components/brand/logo-mark";
import { AdminNav } from "@/components/layout/admin-nav";
import { AdminMobileNav } from "@/components/layout/admin-mobile-nav";
import { UserMenu } from "@/components/layout/user-menu";
import { visibleAdminNav } from "@/components/layout/nav-config";
import type { CurrentUser } from "@/lib/auth/session";

/** Operations-centre shell: deep green sidebar, light working canvas. */
export function AdminShell({ user, tournamentName, children }: { user: CurrentUser; tournamentName: string; children: ReactNode }) {
  const groups = visibleAdminNav(user.permissions, user.roles, user.isSuperAdmin);
  return (
    <div className="min-h-screen bg-[#f4f1ea]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-sidebar text-sidebar-foreground lg:flex">
        <Link href="/admin" className="flex items-center gap-3 border-b border-sidebar-border px-5 py-5">
          <LogoMark className="size-10" />
          <span className="flex flex-col leading-tight">
            <span className="font-display text-[0.65rem] font-semibold uppercase tracking-[0.25em] text-gold-400">Operations</span>
            <span className="font-display text-base font-bold uppercase text-cream">Control centre</span>
          </span>
        </Link>
        <div className="flex-1 overflow-y-auto px-3 py-6">
          <Suspense fallback={null}>
            <AdminNav groups={groups} />
          </Suspense>
        </div>
        <div className="border-t border-sidebar-border px-5 py-4 text-xs text-sidebar-foreground/60">
          <p className="truncate font-medium text-sidebar-foreground/80">{tournamentName}</p>
          <p className="truncate">{user.roles.map((role) => role.replace(/_/g, " ").toLowerCase()).join(", ") || "No role"}</p>
        </div>
      </aside>
      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-sand-300 bg-white/90 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-2">
            <AdminMobileNav groups={groups} />
            <span className="font-display text-lg font-bold uppercase tracking-wide text-forest-900 lg:hidden">Control centre</span>
          </div>
          <div className="flex items-center gap-4">
            <Link
              href="/"
              target="_blank"
              className="hidden items-center gap-1.5 text-sm font-medium text-charcoal-500 hover:text-forest-800 sm:flex"
            >
              View website <ExternalLink className="size-3.5" aria-hidden />
            </Link>
            <UserMenu name={user.name} email={user.email} showAdminLink />
          </div>
        </header>
        <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
