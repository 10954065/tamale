import { AlertTriangle, Info, Megaphone } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PublicAnnouncement } from "@/services/public/content";

const LEVEL_STYLE = {
  INFO: { box: "border-forest-300 bg-forest-50 text-forest-900", icon: Info, label: "Notice" },
  IMPORTANT: { box: "border-gold-500/60 bg-gold-100 text-forest-950", icon: Megaphone, label: "Important" },
  URGENT: { box: "border-danger/40 bg-danger/10 text-danger", icon: AlertTriangle, label: "Urgent" },
} as const;

/** Public announcements published by the organisers (plain text only). */
export function AnnouncementList({ announcements }: { announcements: PublicAnnouncement[] }) {
  if (announcements.length === 0) return null;
  return (
    <section aria-label="Announcements" className="mx-auto max-w-7xl space-y-2 px-4 pt-6 sm:px-6">
      {announcements.map((item) => {
        const style = LEVEL_STYLE[item.level];
        const Icon = style.icon;
        return (
          <div
            key={item.id}
            role={item.level === "URGENT" ? "alert" : undefined}
            className={cn("flex gap-3 rounded-lg border px-4 py-3 text-sm", style.box)}
          >
            <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>
              <span className="sr-only">{style.label}: </span>
              <strong className="font-semibold">{item.title}</strong>
              {item.body ? <span className="opacity-80"> — {item.body}</span> : null}
            </p>
          </div>
        );
      })}
    </section>
  );
}
