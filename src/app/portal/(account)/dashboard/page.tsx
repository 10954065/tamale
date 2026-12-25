import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Bell, ClipboardList, IdCard } from "lucide-react";
import { MatchCard } from "@/components/public/match-card";
import { DataUnavailable, EmptyState } from "@/components/public/states";
import { TeamCrest } from "@/components/public/team-crest";
import { AccreditationCard, NotificationItem, RegistrationCard } from "@/components/portal/portal-cards";
import { Panel, PanelSkeleton, PortalHeader, StatTile, StatusBadge } from "@/components/portal/portal-ui";
import { requireUser } from "@/lib/auth/session";
import { formatDateLong } from "@/lib/format";
import { markAllNotificationsReadAction } from "@/lib/notifications/actions";
import { ROLE_META } from "@/lib/permissions/catalog";
import { REGISTRATION_STATUS, registrationNeedsAction } from "@/lib/status-labels";
import { getSiteBranding, registrationWindow, registrationWindowMessage } from "@/lib/tournament";
import { listPublicMatches } from "@/services/public/competition";
import { getAccessZones } from "@/services/public/edition";
import { countUnreadNotifications, listLatestNotifications } from "@/services/portal/notifications";
import { listMyAccreditations, listMyRegistrations } from "@/services/portal/records";
import { listManagedTeams } from "@/services/portal/teams";

export const metadata: Metadata = { title: "Dashboard" };

const UPCOMING_STATES = new Set(["SCHEDULED", "LIVE", "HALF_TIME", "POSTPONED"]);

async function Welcome() {
  const user = await requireUser();
  const unread = await countUnreadNotifications(user.id);
  const firstName = user.name.split(/\s+/)[0] ?? user.name;
  const roles = user.roles.map((role) => ROLE_META[role].name);
  return (
    <PortalHeader
      eyebrow="Participant portal"
      title={`Welcome, ${firstName}`}
      description={roles.length > 0 ? `Signed in as ${roles.join(", ")}.` : "Track your registrations, documents and accreditation here."}
      actions={
        unread > 0 ? (
          <Link
            href="/portal/notifications"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-gold-500 px-4 font-display text-sm font-bold uppercase tracking-wide text-forest-950 hover:bg-gold-400"
          >
            <Bell className="size-4" aria-hidden /> {unread} unread
          </Link>
        ) : null
      }
    />
  );
}

async function RegistrationsPanel() {
  const user = await requireUser();
  const registrations = await listMyRegistrations(user);
  if (registrations.length === 0) {
    const branding = await getSiteBranding();
    const state = registrationWindow(branding.registrationOpensAt, branding.registrationClosesAt, new Date());
    return (
      <Panel title="Your registrations">
        <EmptyState
          icon={<ClipboardList className="size-6" aria-hidden />}
          title="No registrations yet"
          description={registrationWindowMessage(state, branding.registrationOpensAt, branding.registrationClosesAt, formatDateLong)}
          action={state === "OPEN" ? { href: "/register", label: "Start a registration" } : { href: "/register", label: "How registration works" }}
        />
      </Panel>
    );
  }
  const ordered = registrations.toSorted(
    (a, b) => Number(registrationNeedsAction(b.status)) - Number(registrationNeedsAction(a.status)),
  );
  return (
    <Panel title="Your registrations" action={{ href: "/portal/registrations", label: "View all" }}>
      <div className="space-y-4">
        {ordered.slice(0, 3).map((registration) => (
          <RegistrationCard key={registration.id} registration={registration} />
        ))}
      </div>
    </Panel>
  );
}

async function TeamsPanel() {
  const user = await requireUser();
  const teams = await listManagedTeams(user);
  if (teams.length === 0) return null;
  return (
    <Panel title={teams.length > 1 ? "Your teams" : "Your team"} action={{ href: "/portal/roster", label: "Open roster" }}>
      <div className="space-y-6">
        {teams.map((team) => (
          <div key={team.id}>
            <div className="flex flex-wrap items-center gap-3">
              <TeamCrest name={team.name} logoUrl={team.logoUrl} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-xl font-bold uppercase text-forest-900">{team.name}</p>
                <p className="text-sm text-charcoal-500">{team.categoryName}</p>
              </div>
              {team.registration ? <StatusBadge meta={REGISTRATION_STATUS[team.registration.status]} /> : null}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              <StatTile label="Players" value={team.counts.players} />
              <StatTile label="Officials" value={team.counts.staff} />
              <StatTile label="Approved" value={team.counts.approved} />
              <StatTile label="In review" value={team.counts.inReview} />
              <StatTile label="Need attention" value={team.counts.needsAction} tone="attention" />
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

async function UpcomingMatchesPanel() {
  const user = await requireUser();
  if (user.managedTeamIds.length === 0) return null;
  const matches = await listPublicMatches();
  if (!matches.ok) {
    return (
      <Panel title="Next matches">
        <DataUnavailable what="The match schedule" />
      </Panel>
    );
  }
  const managed = new Set(user.managedTeamIds);
  const upcoming = matches.data
    .filter((match) => UPCOMING_STATES.has(match.state))
    .filter((match) => [match.home.team?.id, match.away.team?.id].some((id) => id !== undefined && managed.has(id)))
    .toSorted((a, b) => (a.scheduledAt?.getTime() ?? Number.MAX_SAFE_INTEGER) - (b.scheduledAt?.getTime() ?? Number.MAX_SAFE_INTEGER))
    .slice(0, 3);
  return (
    <Panel title="Next matches" action={{ href: "/fixtures", label: "Full schedule" }}>
      {upcoming.length === 0 ? (
        <p className="text-sm text-charcoal-500">No upcoming matches have been published for your team yet.</p>
      ) : (
        <div className="space-y-3">
          {upcoming.map((match) => (
            <MatchCard key={match.id} match={match} />
          ))}
        </div>
      )}
    </Panel>
  );
}

async function AccreditationPanel() {
  const user = await requireUser();
  const [accreditations, zones] = await Promise.all([listMyAccreditations(user), getAccessZones()]);
  const zoneNames = Object.fromEntries(zones.map((zone) => [zone.code, zone.name]));
  return (
    <Panel title="Accreditation" action={accreditations.length > 0 ? { href: "/portal/accreditation", label: "Details" } : undefined}>
      {accreditations[0] ? (
        <AccreditationCard accreditation={accreditations[0]} zoneNames={zoneNames} />
      ) : (
        <div className="flex gap-3 text-sm text-charcoal-500">
          <IdCard className="mt-0.5 size-5 shrink-0 text-forest-700" aria-hidden />
          <p>No accreditation has been issued to you yet. Badges are issued once a participant registration is approved.</p>
        </div>
      )}
    </Panel>
  );
}

async function NotificationsPanel() {
  const user = await requireUser();
  const notifications = await listLatestNotifications(user.id, 5);
  const hasUnread = notifications.some((notification) => !notification.readAt);
  return (
    <Panel title="Notifications" action={{ href: "/portal/notifications", label: "All" }}>
      {notifications.length === 0 ? (
        <p className="text-sm text-charcoal-500">You have no notifications yet.</p>
      ) : (
        <>
          <ul className="-mx-3 space-y-1">
            {notifications.map((notification) => (
              <NotificationItem key={notification.id} notification={notification} />
            ))}
          </ul>
          {hasUnread ? (
            <form action={markAllNotificationsReadAction} className="mt-3 border-t border-sand-200 pt-3">
              <button type="submit" className="text-sm font-semibold text-forest-700 hover:underline">
                Mark all as read
              </button>
            </form>
          ) : null}
        </>
      )}
    </Panel>
  );
}

export default function PortalDashboardPage() {
  return (
    <>
      <Suspense fallback={<div className="mb-8 h-20" aria-hidden />}>
        <Welcome />
      </Suspense>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          <Suspense fallback={<PanelSkeleton />}>
            <TeamsPanel />
          </Suspense>
          <Suspense fallback={<PanelSkeleton />}>
            <RegistrationsPanel />
          </Suspense>
          <Suspense fallback={<PanelSkeleton rows={2} />}>
            <UpcomingMatchesPanel />
          </Suspense>
        </div>
        <div className="min-w-0 space-y-6">
          <Suspense fallback={<PanelSkeleton rows={2} />}>
            <AccreditationPanel />
          </Suspense>
          <Suspense fallback={<PanelSkeleton rows={4} />}>
            <NotificationsPanel />
          </Suspense>
        </div>
      </div>
    </>
  );
}
