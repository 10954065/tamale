import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { FileSpreadsheet, FileText, UserPlus, Users } from "lucide-react";
import { EmptyState } from "@/components/public/states";
import { LinkButton, OrganiserNote, Panel, PanelSkeleton, PortalHeader, StatusBadge } from "@/components/portal/portal-ui";
import { TeamDecisionControls } from "@/components/portal/registration-actions";
import { requireUser } from "@/lib/auth/session";
import { participantRoleLabel } from "@/lib/registrations/choices";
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
  if (member.type === "PLAYER") return member.position ? participantRoleLabel(member.position) : "Player";
  return participantRoleLabel(member.role ?? member.type);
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

function RosterActions({ team }: { team: ManagedTeam }) {
  if (team.registration?.status !== "APPROVED") {
    return (
      <OrganiserNote tone="attention" title="Players and officials can be added once the team is approved">
        {team.name} is {team.registration ? REGISTRATION_STATUS[team.registration.status].label.toLowerCase() : "not registered yet"}. Follow the
        team application under Registrations.
      </OrganiserNote>
    );
  }
  const exportBase = `/api/portal/teams/${team.id}/roster`;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap gap-2">
        <LinkButton href={`/register/player?team=${team.id}`}>
          <UserPlus className="size-4" aria-hidden /> Add player
        </LinkButton>
        <LinkButton href={`/register/coach?team=${team.id}`} variant="secondary">
          Add coach
        </LinkButton>
        <LinkButton href={`/register/official?team=${team.id}`} variant="secondary">
          Add team official
        </LinkButton>
      </div>
      <div className="flex flex-wrap gap-3 text-sm font-semibold">
        <a href={`${exportBase}?format=xlsx`} className="inline-flex items-center gap-1.5 text-forest-800 underline-offset-4 hover:underline">
          <FileSpreadsheet className="size-4" aria-hidden /> Excel
        </a>
        <a href={`${exportBase}?format=pdf`} className="inline-flex items-center gap-1.5 text-forest-800 underline-offset-4 hover:underline">
          <FileText className="size-4" aria-hidden /> PDF
        </a>
      </div>
    </div>
  );
}

function PendingConfirmations({ team, members }: { team: ManagedTeam; members: RosterMember[] }) {
  return (
    <Panel title={`Waiting for your confirmation (${members.length})`}>
      <p className="mb-4 text-sm text-charcoal-700">
        These people registered themselves to {team.name}. Confirm the ones who are part of your squad; the organisers review them next.
      </p>
      <ul className="divide-y divide-sand-200">
        {members.map((member) => (
          <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="font-semibold text-charcoal">
                {member.jerseyNumber ? <span className="mr-2 font-display text-forest-800 tabular-nums">#{member.jerseyNumber}</span> : null}
                {member.name}
              </p>
              <p className="text-sm text-charcoal-500">
                {memberRole(member)} · <span className="font-mono text-xs">{member.registration?.reference}</span>
              </p>
            </div>
            {member.registration ? <TeamDecisionControls registrationId={member.registration.id} name={member.name} /> : null}
          </li>
        ))}
      </ul>
    </Panel>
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
  const awaiting = roster.filter((member) => member.registration?.status === "PENDING_TEAM_CONFIRMATION");

  return (
    <>
      {teams.length > 1 ? <TeamTabs teams={teams} selectedId={team.id} /> : null}
      <div className="space-y-6">
        <RosterActions team={team} />
        {awaiting.length > 0 ? <PendingConfirmations team={team} members={awaiting} /> : null}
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
