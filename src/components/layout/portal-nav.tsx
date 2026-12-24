"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { PortalNavItem } from "@/components/layout/nav-config";
import { cn } from "@/lib/utils";

export function PortalNav({ items }: { items: PortalNavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Portal" className="-mb-px flex gap-1 overflow-x-auto [scrollbar-width:none]">
      {items.map((item) => {
        const active = pathname === item.href || Boolean(pathname?.startsWith(`${item.href}/`));
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-t-md px-3 py-2.5 font-display text-sm font-semibold uppercase tracking-wide text-cream/70 transition-colors hover:text-cream",
              active && "bg-cream-50 text-forest-900 hover:text-forest-900",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
