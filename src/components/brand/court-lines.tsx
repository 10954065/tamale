import type { SVGProps } from "react";

/**
 * Top view of a handball court (40 × 20 m, 10 units per metre): goal areas, dashed
 * free-throw lines, 7 m and 4 m marks and the centre line. Decorative only.
 */
const HALF_COURT =
  "M0,25 A60,60 0 0 1 60,85 L60,115 A60,60 0 0 1 0,175";
const FREE_THROW = "M29.6,0 A90,90 0 0 1 90,85 L90,115 A90,90 0 0 1 29.6,200";

function Half() {
  return (
    <>
      <path d={HALF_COURT} />
      <path d={FREE_THROW} strokeDasharray="6 6" />
      <path d="M70,95 V105 M40,98.5 V101.5" />
      <path d="M0,85 H-8 V115 H0" />
    </>
  );
}

export function CourtLines(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="-10 -2 420 204" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden {...props}>
      <rect x="0" y="0" width="400" height="200" />
      <path d="M200,0 V200" />
      <circle cx="200" cy="100" r="2.5" fill="currentColor" stroke="none" />
      <Half />
      <g transform="translate(400 0) scale(-1 1)">
        <Half />
      </g>
    </svg>
  );
}
