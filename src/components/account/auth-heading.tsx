import type { ReactNode } from "react";
import { Info } from "lucide-react";

export function AuthHeading({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-8">
      <p className="font-display text-xs font-bold uppercase tracking-[0.3em] text-gold-700">{eyebrow}</p>
      <h1 className="mt-2 text-4xl font-extrabold uppercase leading-none text-forest-900">{title}</h1>
      {children ? <div className="mt-3 text-charcoal-500">{children}</div> : null}
      <div className="mt-6 zigzag-rule w-24 opacity-80" aria-hidden />
    </div>
  );
}

/** Informational banner shown above a form (e.g. after a password reset). */
export function AuthNotice({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="mb-5 flex items-start gap-2.5 rounded-lg border border-info/25 bg-info/6 px-3.5 py-3 text-sm text-info">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>{children}</p>
    </div>
  );
}

export function FormSkeleton({ fields = 2 }: { fields?: number }) {
  return (
    <div className="space-y-5" aria-hidden>
      {Array.from({ length: fields }, (_, index) => (
        <div key={index} className="space-y-2">
          <div className="h-4 w-28 animate-pulse rounded bg-sand-300 motion-reduce:animate-none" />
          <div className="h-11 animate-pulse rounded-lg bg-sand-200 motion-reduce:animate-none" />
        </div>
      ))}
      <div className="h-11 animate-pulse rounded-lg bg-forest-800/20 motion-reduce:animate-none" />
    </div>
  );
}
