import type { Metadata } from "next";
import { Suspense } from "react";
import { IdCard, QrCode, ShieldAlert } from "lucide-react";
import { EmptyState } from "@/components/public/states";
import { AccreditationCard } from "@/components/portal/portal-cards";
import { Panel, PanelSkeleton, PortalHeader } from "@/components/portal/portal-ui";
import { requireUser } from "@/lib/auth/session";
import { getAccessZones } from "@/services/public/edition";
import { listMyAccreditations } from "@/services/portal/records";

export const metadata: Metadata = { title: "Accreditation" };

async function AccreditationList() {
  const user = await requireUser();
  const [accreditations, zones] = await Promise.all([listMyAccreditations(user), getAccessZones()]);
  if (accreditations.length === 0) {
    return (
      <EmptyState
        icon={<IdCard className="size-6" aria-hidden />}
        title="No accreditation issued yet"
        description="Accreditation is issued by the organisers after a participant registration is approved. You will be notified when your badge is ready."
      />
    );
  }
  const zoneNames = Object.fromEntries(zones.map((zone) => [zone.code, zone.name]));
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {accreditations.map((accreditation) => (
        <AccreditationCard key={accreditation.id} accreditation={accreditation} zoneNames={zoneNames} />
      ))}
    </div>
  );
}

export default function PortalAccreditationPage() {
  return (
    <>
      <PortalHeader
        eyebrow="Tournament access"
        title="Accreditation"
        description="Your tournament badge, the areas it opens and whether it is currently valid."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <Suspense fallback={<PanelSkeleton rows={2} />}>
            <AccreditationList />
          </Suspense>
        </div>
        <Panel title="Using your badge">
          <ul className="space-y-4 text-sm text-charcoal-700">
            <li className="flex gap-3">
              <QrCode className="mt-0.5 size-5 shrink-0 text-forest-700" aria-hidden />
              <span>Wear your badge visibly at all times. Officials scan its QR code at venue checkpoints to confirm it is valid.</span>
            </li>
            <li className="flex gap-3">
              <IdCard className="mt-0.5 size-5 shrink-0 text-forest-700" aria-hidden />
              <span>Printed badges are collected from the accreditation desk. Bring the identification you registered with.</span>
            </li>
            <li className="flex gap-3">
              <ShieldAlert className="mt-0.5 size-5 shrink-0 text-forest-700" aria-hidden />
              <span>Report a lost or damaged badge to the organisers straight away: it will be cancelled and a replacement issued.</span>
            </li>
          </ul>
        </Panel>
      </div>
    </>
  );
}
