import type { ReactNode } from "react";
import Link from "next/link";
import { CloudOff } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: { href: string; label: string };
  className?: string;
}

/** Honest empty state: nothing has been published yet (never placeholder data). */
export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-dashed border-sand-500/70 bg-cream-50 px-6 py-12 text-center",
        className,
      )}
    >
      <div className="absolute inset-0 pattern-sirigu-ink" aria-hidden />
      <div className="relative mx-auto max-w-md">
        {icon ? <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-forest-50 text-forest-700">{icon}</div> : null}
        <p className="font-display text-xl font-bold uppercase text-forest-900">{title}</p>
        {description ? <div className="mt-2 text-sm text-charcoal-500">{description}</div> : null}
        {action ? (
          <Link
            href={action.href}
            className="mt-5 inline-flex font-display text-sm font-bold uppercase tracking-wider text-forest-800 underline decoration-gold-500 decoration-2 underline-offset-4 hover:text-gold-700"
          >
            {action.label}
          </Link>
        ) : null}
      </div>
    </div>
  );
}

/** Shown when data could not be loaded, so an outage is never mistaken for "no data". */
export function DataUnavailable({ what = "This information", className }: { what?: string; className?: string }) {
  return (
    <div role="status" className={cn("flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/5 p-5 text-sm", className)}>
      <CloudOff className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
      <div>
        <p className="font-semibold text-charcoal">{what} is temporarily unavailable.</p>
        <p className="mt-0.5 text-charcoal-500">Please refresh in a moment. Results and fixtures are not affected.</p>
      </div>
    </div>
  );
}
