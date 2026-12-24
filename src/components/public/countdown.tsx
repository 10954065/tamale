"use client";

import { useSyncExternalStore } from "react";

interface CountdownProps {
  /** ISO timestamp of the target moment. */
  target: string;
  label: string;
}

const UNITS = [
  { key: "days", label: "Days", ms: 86_400_000 },
  { key: "hours", label: "Hours", ms: 3_600_000 },
  { key: "minutes", label: "Mins", ms: 60_000 },
  { key: "seconds", label: "Secs", ms: 1_000 },
] as const;

/** A one-second clock as an external store, so React re-renders on each tick. */
function subscribeToClock(onTick: () => void): () => void {
  const timer = window.setInterval(onTick, 1000);
  return () => window.clearInterval(timer);
}
const currentSecond = () => Math.floor(Date.now() / 1000) * 1000;
/** The server (and hydration) render shows placeholders, avoiding mismatches. */
const noTimeOnServer = () => null;

function split(remainingMs: number): number[] {
  let rest = Math.max(0, remainingMs);
  return UNITS.map((unit) => {
    const value = Math.floor(rest / unit.ms);
    rest -= value * unit.ms;
    return value;
  });
}

/** Live countdown to a fixed moment; disappears once the moment has passed. */
export function Countdown({ target, label }: CountdownProps) {
  const now = useSyncExternalStore(subscribeToClock, currentSecond, noTimeOnServer);
  const targetMs = Date.parse(target);

  if (Number.isNaN(targetMs) || (now !== null && now >= targetMs)) return null;
  const values = now === null ? null : split(targetMs - now);

  return (
    <div>
      <p className="font-display text-xs font-bold uppercase tracking-[0.3em] text-gold-400">{label}</p>
      <div className="mt-3 grid grid-cols-4 gap-2" role="timer" aria-live="off">
        {UNITS.map((unit, index) => (
          <div key={unit.key} className="rounded-lg border border-cream/15 bg-forest-950/50 px-2 py-3 text-center backdrop-blur">
            <p className="font-display text-3xl font-extrabold tabular-nums text-cream sm:text-4xl">
              {values ? String(values[index]).padStart(2, "0") : "--"}
            </p>
            <p className="mt-0.5 text-[0.65rem] font-semibold uppercase tracking-widest text-cream/60">{unit.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
