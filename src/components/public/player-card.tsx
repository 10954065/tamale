import Image from "next/image";
import Link from "next/link";
import { initials } from "@/lib/format";
import { participantRoleLabel } from "@/lib/registrations/choices";
import type { PublicPlayer } from "@/services/public/types";

/** Public player tile: name, number, position and team. Photo only with media consent. */
export function PlayerCard({ player, showTeam = true }: { player: PublicPlayer; showTeam?: boolean }) {
  return (
    <article className="group relative flex overflow-hidden rounded-xl border border-sand-400/70 bg-white">
      <div className="relative w-24 shrink-0 bg-forest-900 sm:w-28">
        {player.photoUrl ? (
          <Image src={player.photoUrl} alt={`Photo of ${player.name}`} fill sizes="112px" className="object-cover" />
        ) : (
          <>
            <div className="absolute inset-0 pattern-sirigu" aria-hidden />
            <span className="absolute inset-0 flex items-center justify-center font-display text-3xl font-extrabold text-cream/80" aria-hidden>
              {initials(player.name)}
            </span>
          </>
        )}
        {player.jerseyNumber !== null ? (
          <span className="absolute bottom-1.5 left-1.5 rounded bg-gold-500 px-1.5 font-display text-sm font-extrabold tabular-nums text-forest-950">
            #{player.jerseyNumber}
          </span>
        ) : null}
      </div>
      <div className="min-w-0 flex-1 p-4">
        <h3 className="truncate font-display text-lg font-bold uppercase leading-tight text-forest-950">{player.name}</h3>
        <p className="mt-0.5 text-sm text-charcoal-500">{player.position ? participantRoleLabel(player.position) : "Position not listed"}</p>
        {showTeam && player.team ? (
          <Link href={`/teams/${player.team.slug}`} className="mt-3 block truncate text-xs font-semibold uppercase tracking-wider text-forest-800 hover:text-gold-700">
            {player.team.name}
            {player.category ? ` · ${player.category.code}` : ""}
          </Link>
        ) : null}
      </div>
    </article>
  );
}
