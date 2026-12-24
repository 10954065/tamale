import { Clock, Hand, OctagonX, Square, Target, Timer } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PublicMatchEvent } from "@/services/public/competition";

interface EventStyle {
  label: string;
  icon: LucideIcon;
  tone: string;
}

const EVENT_STYLE: Record<string, EventStyle> = {
  GOAL: { label: "Goal", icon: Target, tone: "bg-forest-800 text-cream" },
  SEVEN_METRE_GOAL: { label: "7 m goal", icon: Target, tone: "bg-forest-800 text-cream" },
  SEVEN_METRE_MISS: { label: "7 m missed", icon: Target, tone: "bg-sand-300 text-charcoal-700" },
  SAVE: { label: "Save", icon: Hand, tone: "bg-forest-100 text-forest-900" },
  YELLOW_CARD: { label: "Yellow card", icon: Square, tone: "bg-warning/20 text-warning" },
  TWO_MINUTE_SUSPENSION: { label: "2-minute suspension", icon: Timer, tone: "bg-ochre-500/15 text-ochre-600" },
  RED_CARD: { label: "Red card", icon: Square, tone: "bg-danger/15 text-danger" },
  BLUE_CARD: { label: "Blue card", icon: Square, tone: "bg-info/15 text-info" },
  TIMEOUT: { label: "Team timeout", icon: Clock, tone: "bg-sand-300 text-charcoal-700" },
};

/** Events shown in the public timeline (assists are folded into the goal line). */
const HIDDEN = new Set(["ASSIST"]);

function clock(event: PublicMatchEvent): string {
  return `${event.minute}′`;
}

function PeriodMarker({ event }: { event: PublicMatchEvent }) {
  const label =
    event.type === "PERIOD_START"
      ? event.period === 1
        ? "Throw-off"
        : `Period ${event.period} starts`
      : event.period === 1
        ? "Half-time"
        : `End of period ${event.period}`;
  const score = event.homeScoreAfter !== null && event.awayScoreAfter !== null ? ` · ${event.homeScoreAfter}–${event.awayScoreAfter}` : "";
  return (
    <li className="flex items-center gap-3 py-2">
      <span className="h-px flex-1 bg-sand-400" aria-hidden />
      <span className="font-display text-xs font-bold uppercase tracking-[0.25em] text-gold-700">
        {label}
        {score}
      </span>
      <span className="h-px flex-1 bg-sand-400" aria-hidden />
    </li>
  );
}

function EventRow({ event }: { event: PublicMatchEvent }) {
  const style = EVENT_STYLE[event.type] ?? { label: event.type, icon: OctagonX, tone: "bg-sand-300 text-charcoal-700" };
  const Icon = style.icon;
  const away = event.side === "away";
  const isGoal = event.type === "GOAL" || event.type === "SEVEN_METRE_GOAL";
  return (
    <li className={cn("flex items-center gap-3 py-1.5", away && "flex-row-reverse text-right")}>
      <span className="w-10 shrink-0 text-center font-display text-sm font-bold tabular-nums text-charcoal-500">{clock(event)}</span>
      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", style.tone)}>
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-forest-950">
          {style.label}
          {event.player ? <span className="font-normal text-charcoal-700"> · {event.player.name}</span> : null}
        </p>
        {event.assist ? <p className="text-xs text-charcoal-500">Assist: {event.assist.name}</p> : null}
      </div>
      {isGoal && event.homeScoreAfter !== null && event.awayScoreAfter !== null ? (
        <span className="shrink-0 rounded bg-cream-50 px-2 py-0.5 font-display text-sm font-extrabold tabular-nums text-forest-900 ring-1 ring-sand-400">
          {event.homeScoreAfter}–{event.awayScoreAfter}
        </span>
      ) : null}
    </li>
  );
}

/** Chronological match timeline: home events on the left, away events on the right. */
export function MatchTimeline({ events }: { events: PublicMatchEvent[] }) {
  return (
    <ol className="rounded-xl border border-sand-400/70 bg-white px-4 py-3">
      {events
        .filter((event) => !HIDDEN.has(event.type))
        .map((event) =>
          event.type === "PERIOD_START" || event.type === "PERIOD_END" ? (
            <PeriodMarker key={event.id} event={event} />
          ) : (
            <EventRow key={event.id} event={event} />
          ),
        )}
    </ol>
  );
}
