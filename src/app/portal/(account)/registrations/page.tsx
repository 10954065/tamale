import type { Metadata } from "next";
import { Suspense } from "react";
import { ClipboardList, Plus } from "lucide-react";
import { EmptyState } from "@/components/public/states";
import { RegistrationCard } from "@/components/portal/portal-cards";
import { LinkButton, PanelSkeleton, PortalHeader } from "@/components/portal/portal-ui";
import { requireUser } from "@/lib/auth/session";
import { registrationNeedsAction } from "@/lib/status-labels";
import { listMyRegistrations } from "@/services/portal/records";

export const metadata: Metadata = { title: "Registrations" };

async function RegistrationList() {
  const user = await requireUser();
  const registrations = await listMyRegistrations(user);
  if (registrations.length === 0) {
    return (
      <EmptyState
        icon={<ClipboardList className="size-6" aria-hidden />}
        title="No registrations yet"
        description="Applications you submit for a team or for yourself appear here with every review step."
        action={{ href: "/register", label: "Start a registration" }}
      />
    );
  }
  const needsAction = registrations.filter((registration) => registrationNeedsAction(registration.status));
  const others = registrations.filter((registration) => !registrationNeedsAction(registration.status));
  return (
    <div className="space-y-8">
      {needsAction.length > 0 ? (
        <section aria-labelledby="needs-action">
          <h2 id="needs-action" className="mb-3 font-display text-lg font-bold uppercase tracking-wide text-[#8a5a12]">
            Needs your attention
          </h2>
          <div className="space-y-4">
            {needsAction.map((registration) => (
              <RegistrationCard key={registration.id} registration={registration} showHistory />
            ))}
          </div>
        </section>
      ) : null}
      {others.length > 0 ? (
        <section aria-labelledby="all-registrations">
          <h2 id="all-registrations" className="mb-3 font-display text-lg font-bold uppercase tracking-wide text-forest-900">
            {needsAction.length > 0 ? "Other registrations" : "All registrations"}
          </h2>
          <div className="space-y-4">
            {others.map((registration) => (
              <RegistrationCard key={registration.id} registration={registration} showHistory />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

export default function PortalRegistrationsPage() {
  return (
    <>
      <PortalHeader
        eyebrow="Applications"
        title="Registrations"
        description="Every application you submitted or manage, with the organisers' review history."
        actions={
          <LinkButton href="/register">
            <Plus className="size-4" aria-hidden /> New registration
          </LinkButton>
        }
      />
      <Suspense fallback={<PanelSkeleton rows={3} />}>
        <RegistrationList />
      </Suspense>
    </>
  );
}
