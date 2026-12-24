import { describe, expect, it } from "vitest";
import { DEFAULT_LOGO_PALETTE, LOGO_VIEWBOX, logoElements, logoSvgString } from "@/lib/branding/logo";

describe("tournament emblem", () => {
  it("renders a standalone SVG document", () => {
    const svg = logoSvgString(DEFAULT_LOGO_PALETTE, 120);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain(`viewBox="${LOGO_VIEWBOX}"`);
    expect(svg).toContain('width="120"');
    expect(svg.trim().endsWith("</svg>")).toBe(true);
  });

  it("uses the brand palette", () => {
    const svg = logoSvgString(DEFAULT_LOGO_PALETTE, 64);
    expect(svg.toUpperCase()).toContain(DEFAULT_LOGO_PALETTE.frame.toUpperCase());
    expect(svg.toUpperCase()).toContain(DEFAULT_LOGO_PALETTE.inner.toUpperCase());
  });

  it("follows a custom palette", () => {
    const palette = { ...DEFAULT_LOGO_PALETTE, frame: "#123456" };
    expect(logoSvgString(palette, 64)).toContain("#123456");
  });

  it("describes only safe SVG primitives", () => {
    for (const element of logoElements(DEFAULT_LOGO_PALETTE)) {
      expect(["path", "circle", "rect", "polyline"]).toContain(element.tag);
    }
  });
});
