import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { STATUS_TONE_CLASSES, type StatusMeta } from "@/lib/status-labels";
import { cn } from "@/lib/utils";

export function StatusBadge({ meta, className }: { meta: StatusMeta; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 font-display text-xs font-bold uppercase tracking-wider whitespace-nowrap",
        STATUS_TONE_CLASSES[meta.tone],
        className,
      )}
    >
      {meta.label}
    </span>
  );
}

export function PortalHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="font-display text-xs font-bold uppercase tracking-[0.3em] text-gold-700">{eyebrow}</p>
        <h1 className="mt-1 text-3xl font-extrabold uppercase leading-none text-forest-900 sm:text-4xl">{title}</h1>
        {description ? <div className="mt-2 max-w-2xl text-charcoal-500">{description}</div> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Panel({
  title,
  action,
  children,
  className,
}: {
  title?: string;
  action?: { href: string; label: string };
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-xl border border-sand-300 bg-white p-5 shadow-[0_1px_0_rgb(16_54_41/0.04)]", className)}>
      {title || action ? (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title ? <h2 className="font-display text-lg font-bold uppercase tracking-wide text-forest-900">{title}</h2> : <span />}
          {action ? (
            <Link
              href={action.href}
              className="group inline-flex items-center gap-1 text-sm font-semibold text-forest-700 hover:text-forest-900"
            >
              {action.label}
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
            </Link>
          ) : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

const LINK_BUTTON_VARIANTS = {
  primary: "bg-forest-800 text-cream hover:bg-forest-700",
  secondary: "border border-forest-800/25 bg-white text-forest-900 hover:bg-forest-50",
} as const;

export function LinkButton({
  href,
  children,
  variant = "primary",
}: {
  href: string;
  children: ReactNode;
  variant?: keyof typeof LINK_BUTTON_VARIANTS;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-lg px-4 font-display text-sm font-bold uppercase tracking-wide transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        LINK_BUTTON_VARIANTS[variant],
      )}
    >
      {children}
    </Link>
  );
}

export function PanelSkeleton({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("rounded-xl border border-sand-300 bg-white p-5", className)} aria-hidden>
      <div className="h-5 w-40 animate-pulse rounded bg-sand-300 motion-reduce:animate-none" />
      <div className="mt-4 space-y-3">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="h-12 animate-pulse rounded-lg bg-sand-200/70 motion-reduce:animate-none" />
        ))}
      </div>
    </div>
  );
}

export function StatTile({ label, value, tone = "default" }: { label: string; value: number; tone?: "default" | "attention" }) {
  return (
    <div
      className={cn(
        "rounded-lg border px-4 py-3",
        tone === "attention" && value > 0 ? "border-warning/40 bg-warning/8" : "border-sand-300 bg-cream-50",
      )}
    >
      <p className="font-display text-3xl font-extrabold leading-none text-forest-900 tabular-nums">{value}</p>
      <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-charcoal-500">{label}</p>
    </div>
  );
}

export function DetailList({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label}>
          <dt className="text-xs font-semibold uppercase tracking-wider text-charcoal-500">{item.label}</dt>
          <dd className="mt-0.5 text-charcoal">{item.value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Applicant-facing message from the organisers (correction request or rejection reason). */
export function OrganiserNote({ tone, title, children }: { tone: "attention" | "danger"; title: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        "rounded-lg border-l-4 px-4 py-3 text-sm",
        tone === "attention" ? "border-warning bg-warning/8" : "border-danger bg-danger/6",
      )}
    >
      <p className="font-semibold text-charcoal">{title}</p>
      <p className="mt-1 whitespace-pre-line text-charcoal-700">{children}</p>
    </div>
  );
}
