import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageHeroProps {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  className?: string;
}

/** Forest-green page header with the Sirigu motif and a gold zigzag rule. */
export function PageHero({ eyebrow, title, description, children, className }: PageHeroProps) {
  return (
    <section className={cn("relative isolate overflow-hidden bg-forest-900 text-cream", className)}>
      <div className="absolute inset-0 -z-10 pattern-sirigu opacity-80" aria-hidden />
      <div
        className="absolute inset-y-0 right-0 -z-10 hidden w-1/2 bg-gradient-to-l from-forest-800/80 to-transparent lg:block"
        aria-hidden
      />
      <div className="mx-auto max-w-7xl px-4 pb-12 pt-14 sm:px-6 sm:pb-16 sm:pt-20">
        {eyebrow ? (
          <p className="font-display text-sm font-bold uppercase tracking-[0.3em] text-gold-400">{eyebrow}</p>
        ) : null}
        <h1 className="mt-3 max-w-4xl text-4xl font-extrabold uppercase leading-[0.95] sm:text-6xl">{title}</h1>
        {description ? <div className="mt-5 max-w-2xl text-base text-cream/75 sm:text-lg">{description}</div> : null}
        {children ? <div className="mt-8">{children}</div> : null}
      </div>
      <div className="zigzag-rule opacity-70" aria-hidden />
    </section>
  );
}
