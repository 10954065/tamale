import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Users } from "lucide-react";
import { EmptyState } from "@/components/public/states";
import { Panel, PanelSkeleton, PortalHeader, StatusBadge } from "@/components/portal/portal-ui";
import { requireUser } from "@/lib/auth/session";
import { humanize } from "@/lib/format";
import { firstParam } from "@/lib/search-params";
import { ACCREDITATION_STATUS, REGISTRATION_STATUS, type StatusMeta } from "@/lib/status-labels";
import { cn } from "@/lib/utils";
import { getManagedRoster, listManagedTeams, type ManagedTeam, type RosterMember } from "@/services/portal/teams";

export const metadata: Metadata = { title: "Roster" };

type SearchParams = PageProps<"/portal/roster">["searchParams"];

function TeamTabs({ teams, selectedId }: { teams: ManagedTeam[]; selectedId: string }) {
  return (
    <nav aria-label="Your teams" className="mb-6 flex flex-wrap gap-2">
      {teams.map((team) => {
        const selected = team.id === selectedId;
        return (
          <Link
            key={team.id}
            href={`/portal/roster?team=${team.id}`}
            aria-current={selected ? "page" : undefined}
            className={cn(
              "rounded-full px-4 py-1.5 font-display text-sm font-bold uppercase tracking-wide transition-colors",
              selected ? "bg-forest-800 text-cream" : "border border-sand-300 bg-white text-forest-900 hover:bg-forest-50",
            )}
          >
            {team.name}
          </Link>
        );
      })}
    </nav>
  );
}

function memberRole(member: RosterMember): string {
  if (member.type === "PLAYER") return member.position ? humanize(member.position) : "Player";
  return member.role ? humanize(member.role) : humanize(member.type);
}

function StatusCell({ meta, code, fallback }: { meta: StatusMeta | null; code?: string; fallback: string }) {
  if (!meta) return <span className="text-charcoal-500">{fallback}</span>;
  return (
    <span className="flex flex-col items-start gap-1">
      <StatusBadge meta={meta} />
      {code ? <span className="font-mono text-xs text-charcoal-500">{code}</span> : null}
    </span>
  );
}

function RosterTable({ caption, members }: { caption: string; members: RosterMember[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-160 text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-sand-300 text-xs uppercase tracking-wider text-charcoal-500">
            <th scope="col" className="w-12 py-2 pr-3 font-semibold">
              No.
            </th>
            <th scope="col" className="py-2 pr-3 font-semibold">
              Name
            </th>
            <th scope="col" className="py-2 pr-3 font-semibold">
              Role
            </th>
            <th scope="col" className="py-2 pr-3 font-semibold">
              Registration
            </th>
            <th scope="col" className="py-2 font-semibold">
              Accreditation
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-sand-200">
          {members.map((member) => (
            <tr key={member.id}>
              <td className="py-3 pr-3 font-display text-lg font-extrabold text-forest-800 tabular-nums">
                {member.jerseyNumber ?? "—"}
              </td>
              <th scope="row" className="py-3 pr-3 font-semibold text-charcoal">
                {member.name}
              </th>
              <td className="py-3 pr-3 text-charcoal-700">{memberRole(member)}</td>
              <td className="py-3 pr-3">
                <StatusCell
                  meta={member.registration ? REGISTRATION_STATUS[member.registration.status] : null}
                  code={member.registration?.reference}
                  fallback="Not registered"
                />
              </td>
              <td className="py-3">
                <StatusCell
                  meta={member.accreditation ? ACCREDITATION_STATUS[member.accreditation.status] : null}
                  code={member.accreditation?.number}
                  fallback="Not issued"
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function Roster({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const teams = await listManagedTeams(user);
  if (teams.length === 0) {
    return (
      <EmptyState
        icon={<Users className="size-6" aria-hidden />}
        title="No roster to show"
        description="Rosters are available to team managers once a team registration has been started."
        action={{ href: "/register", label: "Registration options" }}
      />
    );
  }

  const requestedId = firstParam((await searchParams).team);
  const team = teams.find((candidate) => candidate.id === requestedId) ?? teams[0]!;
  const roster = (await getManagedRoster(user, team.id)) ?? [];
  const players = roster.filter((member) => member.type === "PLAYER");
  const staff = roster.filter((member) => member.type !== "PLAYER");

  return (
    <>
      {teams.length > 1 ? <TeamTabs teams={teams} selectedId={team.id} /> : null}
      <div className="space-y-6">
        <Panel title={`Players (${players.length})`}>
          {players.length > 0 ? (
            <RosterTable caption={`${team.name} players`} members={players} />
          ) : (
            <p className="text-sm text-charcoal-500">No players have been registered to {team.name} yet.</p>
          )}
        </Panel>
        <Panel title={`Officials (${staff.length})`}>
          {staff.length > 0 ? (
            <RosterTable caption={`${team.name} officials`} members={staff} />
          ) : (
            <p className="text-sm text-charcoal-500">No coaches or team officials have been registered to {team.name} yet.</p>
          )}
        </Panel>
      </div>
    </>
  );
}

export default function PortalRosterPage({ searchParams }: PageProps<"/portal/roster">) {
  return (
    <>
      <PortalHeader
        eyebrow="Team management"
        title="Roster"
        description="Everyone registered to your team, with their registration and accreditation status."
      />
      <Suspense fallback={<PanelSkeleton rows={6} />}>
        <Roster searchParams={searchParams} />
      </Suspense>
    </>
  );
}
