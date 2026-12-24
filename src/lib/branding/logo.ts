import { BRAND_COLORS } from "@/lib/branding/constants";

/**
 * Original tournament emblem.
 *
 * Concept: a diamond (the Sirigu painted diamond) framed in gold. At its crown sits a
 * Sudano-Sahelian tower with protruding timber beams (toron), recalling the mud
 * architecture of the North. At its heart is a handball with panel seams; below, a
 * double zigzag band from northern wall painting. The geometry is described once as
 * data and rendered both as React SVG (web) and as an SVG string (PDF badges and
 * lanyard artwork), so every surface uses the identical mark.
 *
 * This is the default mark only. Administrators can upload the official logo, which
 * then replaces it everywhere.
 */
export interface LogoElement {
  tag: "path" | "circle" | "rect" | "polyline";
  attrs: Record<string, string | number>;
}

export interface LogoPalette {
  frame: string;
  outer: string;
  inner: string;
  accent: string;
  ball: string;
  seam: string;
}

export const DEFAULT_LOGO_PALETTE: LogoPalette = {
  frame: BRAND_COLORS.gold,
  outer: BRAND_COLORS.deepGreen,
  inner: BRAND_COLORS.forest,
  accent: BRAND_COLORS.gold,
  ball: BRAND_COLORS.cream,
  seam: BRAND_COLORS.forest,
};

export const LOGO_VIEWBOX = "0 0 200 200";

export function logoElements(palette: LogoPalette = DEFAULT_LOGO_PALETTE): LogoElement[] {
  const seam = { fill: "none", stroke: palette.seam, "stroke-width": 3.4, "stroke-linecap": "round" };
  return [
    { tag: "path", attrs: { d: "M100 3 L197 100 L100 197 L3 100 Z", fill: palette.frame } },
    { tag: "path", attrs: { d: "M100 13 L187 100 L100 187 L13 100 Z", fill: palette.outer } },
    { tag: "path", attrs: { d: "M100 22 L178 100 L100 178 L22 100 Z", fill: palette.inner } },
    // Sudano-Sahelian tower with toron beams
    {
      tag: "path",
      attrs: {
        d: "M100 33 L109 43 L109 49 L116 49 L116 67 L84 67 L84 49 L91 49 L91 43 Z",
        fill: palette.accent,
      },
    },
    { tag: "rect", attrs: { x: 78, y: 54, width: 7, height: 2.6, rx: 0.6, fill: palette.accent } },
    { tag: "rect", attrs: { x: 115, y: 54, width: 7, height: 2.6, rx: 0.6, fill: palette.accent } },
    { tag: "rect", attrs: { x: 78, y: 61, width: 7, height: 2.6, rx: 0.6, fill: palette.accent } },
    { tag: "rect", attrs: { x: 115, y: 61, width: 7, height: 2.6, rx: 0.6, fill: palette.accent } },
    { tag: "rect", attrs: { x: 97, y: 52, width: 6, height: 8, rx: 3, fill: palette.inner } },
    // Painted dots at the side vertices
    { tag: "circle", attrs: { cx: 40, cy: 100, r: 4.2, fill: palette.accent } },
    { tag: "circle", attrs: { cx: 160, cy: 100, r: 4.2, fill: palette.accent } },
    // Handball
    { tag: "circle", attrs: { cx: 100, cy: 106, r: 31, fill: palette.ball } },
    { tag: "circle", attrs: { cx: 100, cy: 106, r: 31, fill: "none", stroke: palette.accent, "stroke-width": 2.5 } },
    { tag: "path", attrs: { d: "M72 96 C 88 104 112 104 128 96", ...seam } },
    { tag: "path", attrs: { d: "M72 116 C 88 108 112 108 128 116", ...seam } },
    { tag: "path", attrs: { d: "M100 76 C 89 94 89 118 100 136", ...seam } },
    { tag: "path", attrs: { d: "M100 76 C 111 94 111 118 100 136", ...seam } },
    // Double zigzag band
    {
      tag: "polyline",
      attrs: {
        points: "74,152 80.5,145 87,152 93.5,145 100,152 106.5,145 113,152 119.5,145 126,152",
        fill: "none",
        stroke: palette.accent,
        "stroke-width": 3,
        "stroke-linejoin": "round",
        "stroke-linecap": "round",
      },
    },
    {
      tag: "polyline",
      attrs: {
        points: "85,163 90.5,157.5 96,163 101.5,157.5 107,163 112.5,157.5 115,160",
        fill: "none",
        stroke: palette.accent,
        "stroke-width": 2.4,
        "stroke-linejoin": "round",
        "stroke-linecap": "round",
        opacity: 0.75,
      },
    },
  ];
}

function escapeAttr(value: string | number): string {
  return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

/** Standalone SVG document for the default emblem (used by PDF rendering). */
export function logoSvgString(palette: LogoPalette = DEFAULT_LOGO_PALETTE, size = 1024): string {
  const body = logoElements(palette)
    .map(({ tag, attrs }) => {
      const attributes = Object.entries(attrs)
        .map(([key, value]) => `${key}="${escapeAttr(value)}"`)
        .join(" ");
      return `<${tag} ${attributes}/>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${LOGO_VIEWBOX}" width="${size}" height="${size}">${body}</svg>`;
}
