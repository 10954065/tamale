import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  action?: { href: string; label: string };
  tone?: "dark" | "light";
  className?: string;
  id?: string;
}

export function SectionHeading({ eyebrow, title, action, tone = "dark", className, id }: SectionHeadingProps) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-4", className)}>
      <div>
        {eyebrow ? (
          <p
            className={cn(
              "font-display text-xs font-bold uppercase tracking-[0.3em]",
              tone === "dark" ? "text-gold-700" : "text-gold-400",
            )}
          >
            {eyebrow}
          </p>
        ) : null}
        <h2
          id={id}
          className={cn(
            "mt-1 text-3xl font-extrabold uppercase leading-none sm:text-4xl",
            tone === "dark" ? "text-forest-900" : "text-cream",
          )}
        >
          {title}
        </h2>
      </div>
      {action ? (
        <Link
          href={action.href}
          className={cn(
            "group inline-flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-wider transition-colors",
            tone === "dark" ? "text-forest-800 hover:text-gold-700" : "text-gold-400 hover:text-gold-200",
          )}
        >
          {action.label}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}
