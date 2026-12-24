import Image from "next/image";
import { cn } from "@/lib/utils";
import type { PublicSponsor } from "@/services/public/types";

/** Sponsor logo (or name when no logo is uploaded), linking out when a website is set. */
export function SponsorLogo({ sponsor, className }: { sponsor: PublicSponsor; className?: string }) {
  const content = sponsor.logoUrl ? (
    <span className="relative block h-12 w-full">
      <Image src={sponsor.logoUrl} alt={sponsor.name} fill sizes="200px" className="object-contain" />
    </span>
  ) : (
    <span className="font-display text-lg font-bold uppercase tracking-wide text-forest-900">{sponsor.name}</span>
  );
  const classes = cn(
    "flex h-24 items-center justify-center rounded-xl border border-sand-400/60 bg-white px-6 text-center grayscale-[35%] transition hover:grayscale-0 hover:shadow-md",
    className,
  );
  return sponsor.website ? (
    <a href={sponsor.website} target="_blank" rel="noopener noreferrer sponsored" className={classes} aria-label={`${sponsor.name} (opens in a new tab)`}>
      {content}
    </a>
  ) : (
    <div className={classes}>{content}</div>
  );
}
