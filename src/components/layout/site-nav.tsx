"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { PUBLIC_NAV } from "@/components/layout/nav-config";
import { cn } from "@/lib/utils";

function isActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function ActivePathLinks({ variant }: { variant: "bar" | "sheet" }) {
  const pathname = usePathname();
  return <NavLinkList pathname={pathname} variant={variant} />;
}

function NavLinkList({ pathname, variant }: { pathname: string | null; variant: "bar" | "sheet" }) {
  return (
    <>
      {PUBLIC_NAV.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              variant === "bar"
                ? "relative px-2.5 py-2 font-display text-[0.95rem] font-semibold uppercase tracking-wide text-charcoal-700 transition-colors hover:text-forest-800 after:absolute after:inset-x-2.5 after:-bottom-[13px] after:h-[3px] after:scale-x-0 after:bg-gold-500 after:transition-transform after:duration-300 hover:after:scale-x-100"
                : "border-b border-sand-300 py-3 font-display text-xl font-bold uppercase tracking-wide text-forest-900",
              active && (variant === "bar" ? "text-forest-900 after:scale-x-100" : "text-gold-700"),
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </>
  );
}

export function SiteNavLinks({ interactive }: { interactive: boolean }) {
  return (
    <nav aria-label="Main navigation" className="hidden items-center lg:flex">
      {interactive ? <ActivePathLinks variant="bar" /> : <NavLinkList pathname={null} variant="bar" />}
    </nav>
  );
}

export function SiteMobileMenu({
  interactive,
  accountHref,
  accountLabel,
}: {
  interactive: boolean;
  accountHref: string;
  accountLabel: string;
}) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
          <Menu className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-[85vw] max-w-sm bg-cream p-0">
        <SheetHeader className="bg-forest-900 p-5 pattern-sirigu">
          <SheetTitle className="font-display text-2xl font-extrabold uppercase text-cream">Menu</SheetTitle>
        </SheetHeader>
        <nav aria-label="Mobile navigation" className="flex flex-col px-5">
          {interactive ? <ActivePathLinks variant="sheet" /> : <NavLinkList pathname={null} variant="sheet" />}
        </nav>
        <div className="mt-auto flex flex-col gap-3 p-5">
          <Button asChild className="h-11 bg-gold-500 font-display text-lg font-bold uppercase text-forest-950 hover:bg-gold-400">
            <Link href="/register">Register now</Link>
          </Button>
          <Button asChild variant="outline" className="h-11 font-display text-lg font-bold uppercase">
            <Link href={accountHref}>{accountLabel}</Link>
          </Button>
          <Link href="/registration/status" className="text-center text-sm font-medium text-charcoal-500 underline-offset-4 hover:underline">
            Check a registration status
          </Link>
        </div>
      </SheetContent>
    </Sheet>
  );
}
