import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/brand/logo-mark";

type TournamentLogoProps = {
  /** URL of an administrator-uploaded logo. When absent the default emblem is shown. */
  logoUrl?: string | null;
  name: string;
  className?: string;
};

/** Renders the official uploaded logo when configured, otherwise the default emblem. */
export function TournamentLogo({ logoUrl, name, className }: TournamentLogoProps) {
  if (logoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- uploaded logos are served by our file route
      <img src={logoUrl} alt={`${name} logo`} className={cn("object-contain", className)} />
    );
  }
  return <LogoMark title={`${name} emblem`} className={className} />;
}

type WordmarkProps = {
  name: string;
  tone?: "light" | "dark";
  className?: string;
};

/** Two-line wordmark: region line in gold, competition line in bold condensed type. */
export function Wordmark({ name, tone = "dark", className }: WordmarkProps) {
  const words = name.trim().split(/\s+/);
  const split = Math.min(2, Math.max(1, words.length - 2));
  const top = words.slice(0, split).join(" ");
  const bottom = words.slice(split).join(" ");
  return (
    <span className={cn("flex flex-col leading-none", className)}>
      <span
        className={cn(
          "font-display text-[0.68rem] font-semibold uppercase tracking-[0.28em]",
          tone === "light" ? "text-gold-400" : "text-gold-700",
        )}
      >
        {top}
      </span>
      <span
        className={cn(
          "font-display text-lg font-extrabold uppercase tracking-wide",
          tone === "light" ? "text-cream" : "text-forest-900",
        )}
      >
        {bottom || top}
      </span>
    </span>
  );
}
