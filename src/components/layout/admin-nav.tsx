"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BadgeCheck,
  ChartColumn,
  CalendarDays,
  FileSpreadsheet,
  Handshake,
  History,
  IdCard,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  Newspaper,
  Palette,
  Printer,
  ScanLine,
  Settings,
  Shield,
  Trophy,
  User,
  Users,
  Volleyball,
  type LucideIcon,
} from "lucide-react";
import type { AdminIconName, AdminNavGroup } from "@/components/layout/nav-config";
import { cn } from "@/lib/utils";

const ICONS: Record<AdminIconName, LucideIcon> = {
  dashboard: LayoutDashboard,
  inbox: Inbox,
  shield: Shield,
  user: User,
  whistle: Volleyball,
  badge: BadgeCheck,
  badgeId: IdCard,
  printer: Printer,
  palette: Palette,
  scan: ScanLine,
  calendar: CalendarDays,
  activity: Activity,
  trophy: Trophy,
  chart: ChartColumn,
  newspaper: Newspaper,
  image: ImageIcon,
  handshake: Handshake,
  file: FileSpreadsheet,
  users: Users,
  settings: Settings,
  history: History,
};

export function AdminNav({ groups, onNavigate }: { groups: AdminNavGroup[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Administration" className="flex flex-col gap-6">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="px-3 font-display text-[0.7rem] font-bold uppercase tracking-[0.22em] text-gold-400/80">{group.label}</p>
          <ul className="mt-2 space-y-0.5">
            {group.items.map((item) => {
              const Icon = ICONS[item.icon];
              const active = item.exact
                ? pathname === item.href
                : pathname === item.href || Boolean(pathname?.startsWith(`${item.href}/`));
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                      active && "bg-sidebar-accent text-sidebar-accent-foreground shadow-[inset_3px_0_0_var(--color-gold-500)]",
                    )}
                  >
                    <Icon className={cn("size-4 shrink-0 text-sidebar-foreground/50 group-hover:text-gold-400", active && "text-gold-400")} aria-hidden />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
