import Image from "next/image";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

interface TeamCrestProps {
  name: string;
  logoUrl: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

const SIZES = {
  sm: { box: "size-8", text: "text-[0.65rem]", px: 32 },
  md: { box: "size-11", text: "text-xs", px: 44 },
  lg: { box: "size-16", text: "text-base", px: 64 },
  xl: { box: "size-28", text: "text-2xl", px: 112 },
} as const;

/** Team logo, or a diamond monogram in the tournament style when no logo is uploaded. */
export function TeamCrest({ name, logoUrl, size = "md", className }: TeamCrestProps) {
  const spec = SIZES[size];
  if (logoUrl) {
    return (
      <span className={cn("relative inline-block shrink-0", spec.box, className)}>
        <Image src={logoUrl} alt="" fill sizes={`${spec.px}px`} className="object-contain" />
      </span>
    );
  }
  return (
    <span className={cn("relative inline-flex shrink-0 items-center justify-center", spec.box, className)} aria-hidden>
      <span className="absolute inset-[14%] rotate-45 rounded-[3px] border-2 border-gold-500 bg-forest-800" />
      <span className={cn("relative font-display font-extrabold uppercase tracking-wide text-cream", spec.text)}>
        {initials(name)}
      </span>
    </span>
  );
}
