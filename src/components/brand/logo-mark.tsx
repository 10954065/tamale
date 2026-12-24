import type { SVGProps } from "react";
import { DEFAULT_LOGO_PALETTE, LOGO_VIEWBOX, logoElements, type LogoPalette } from "@/lib/branding/logo";

type LogoMarkProps = SVGProps<SVGSVGElement> & {
  palette?: LogoPalette;
  title?: string;
};

function toReactProps(attrs: Record<string, string | number>): Record<string, string | number> {
  return Object.fromEntries(
    Object.entries(attrs).map(([key, value]) => [key.replace(/-([a-z])/g, (_, char: string) => char.toUpperCase()), value]),
  );
}

/** The default tournament emblem rendered as inline SVG. */
export function LogoMark({ palette = DEFAULT_LOGO_PALETTE, title = "Tournament emblem", ...props }: LogoMarkProps) {
  return (
    <svg viewBox={LOGO_VIEWBOX} role="img" aria-label={title} {...props}>
      <title>{title}</title>
      {logoElements(palette).map(({ tag: Tag, attrs }, index) => (
        <Tag key={index} {...toReactProps(attrs)} />
      ))}
    </svg>
  );
}
