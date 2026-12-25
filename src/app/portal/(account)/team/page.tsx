import type { Metadata } from "next";
import { Suspense } from "react";
import { Users } from "lucide-react";
import { EmptyState } from "@/components/public/states";
import { TeamCrest } from "@/components/public/team-crest";
import {
  DetailList,
  LinkButton,
  OrganiserNote,
  Panel,
  PanelSkeleton,
  PortalHeader,
  StatTile,
  StatusBadge,
} from "@/components/portal/portal-ui";
import { requireUser } from "@/lib/auth/session";
import { formatPhone } from "@/lib/phone";
import { REGISTRATION_STATUS } from "@/lib/status-labels";
import { listManagedTeams, type ManagedTeam } from "@/services/portal/teams";

export const metadata: Metadata = { title: "My team" };

function contactLine(name: string | null, phone: string | null): string {
  return [name, formatPhone(phone)].filter(Boolean).join(" · ");
}

function RegistrationSummary({ registration }: { registration: NonNullable<ManagedTeam["registration"]> }) {
  const meta = REGISTRATION_STATUS[registration.status];
  return (
    <div className="space-y-3 rounded-lg border border-sand-300 bg-cream-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-charcoal-500">
          Team registration <span className="font-mono font-semibold text-charcoal">{registration.reference}</span>
        </p>
        <StatusBadge meta={meta} />
      </div>
      <p className="text-sm text-charcoal-700">{meta.guidance}</p>
      {registration.correctionNotes ? (
        <OrganiserNote tone="attention" title="Changes requested by the organisers">
          {registration.correctionNotes}
        </OrganiserNote>
      ) : null}
      {registration.rejectionReason ? (
        <OrganiserNote tone="danger" title="Reason given">
          {registration.rejectionReason}
        </OrganiserNote>
      ) : null}
    </div>
  );
}

function TeamPanel({ team }: { team: ManagedTeam }) {
  const isPublic = team.registration?.status === "APPROVED";
  return (
    <Panel>
      <div className="flex flex-wrap items-center gap-4">
        <TeamCrest name={team.name} logoUrl={team.logoUrl} size="lg" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-2xl font-extrabold uppercase text-forest-900">{team.name}</h2>
          <p className="text-sm text-charcoal-500">{team.categoryName}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <LinkButton href={`/portal/roster?team=${team.id}`}>Roster</LinkButton>
          {isPublic ? (
            <LinkButton href={`/teams/${team.slug}`} variant="secondary">
              Public page
            </LinkButton>
          ) : null}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <StatTile label="Players" value={team.counts.players} />
        <StatTile label="Officials" value={team.counts.staff} />
        <StatTile label="Approved" value={team.counts.approved} />
        <StatTile label="In review" value={team.counts.inReview} />
        <StatTile label="Need attention" value={team.counts.needsAction} tone="attention" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="mb-3 font-display text-sm font-bold uppercase tracking-wider text-forest-800">Team details</h3>
          <DetailList
            items={[
              { label: "Short name", value: team.shortName },
              { label: "Institution", value: team.institution },
              { label: "District", value: team.district },
              { label: "Region", value: team.region },
              { label: "Manager", value: contactLine(team.managerName, team.managerPhone) },
              { label: "Manager email", value: team.managerEmail },
              { label: "Alternative contact", value: contactLine(team.altContactName, team.altContactPhone) },
            ]}
          />
          <p className="mt-3 text-xs text-charcoal-500">
            Contact details are visible only to you and the organisers. To change them, contact the organisers.
          </p>
        </div>
        <div>
          <h3 className="mb-3 font-display text-sm font-bold uppercase tracking-wider text-forest-800">Registration</h3>
          {team.registration ? (
            <RegistrationSummary registration={team.registration} />
          ) : (
            <p className="text-sm text-charcoal-500">No team registration has been submitted yet.</p>
          )}
        </div>
      </div>
    </Panel>
  );
}

async function TeamList() {
  const user = await requireUser();
  const teams = await listManagedTeams(user);
  if (teams.length === 0) {
    return (
      <EmptyState
        icon={<Users className="size-6" aria-hidden />}
        title="You are not managing a team"
        description="Team managers see their team's details, registration progress and roster here once a team registration has been started."
        action={{ href: "/register", label: "Registration options" }}
      />
    );
  }
  return (
    <div className="space-y-6">
      {teams.map((team) => (
        <TeamPanel key={team.id} team={team} />
      ))}
    </div>
  );
}

export default function PortalTeamPage() {
  return (
    <>
      <PortalHeader
        eyebrow="Team management"
        title="My team"
        description="Your team's details, registration status and how far each squad member has got."
      />
      <Suspense fallback={<PanelSkeleton rows={4} />}>
        <TeamList />
      </Suspense>
    </>
  );
}
