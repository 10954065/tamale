import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import {
  DetailHeading,
  DocumentsSection,
  DuplicatesSection,
  HistorySection,
  ParticipantSection,
  ReviewPanel,
  SensitiveSection,
  TeamSection,
} from "@/components/admin/registrations/registration-detail";
import { PanelSkeleton } from "@/components/portal/portal-ui";
import { requirePermission } from "@/lib/auth/session";
import { getRegistrationForAdmin } from "@/services/registrations/admin";

export const metadata: Metadata = { title: "Review registration" };

const RECORD_ID = /^[a-z0-9]{20,40}$/;

type Params = PageProps<"/admin/registrations/[id]">["params"];

async function RegistrationReview({ params }: { params: Params }) {
  const { id } = await params;
  if (!RECORD_ID.test(id)) notFound();
  const viewer = await requirePermission(["teams.view", "participants.view"], `/admin/registrations/${id}`);
  const detail = await getRegistrationForAdmin(viewer, id);
  if (!detail) notFound();

  return (
    <>
      <DetailHeading detail={detail} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)]">
        <div className="space-y-6">
          {detail.team ? <TeamSection team={detail.team} /> : null}
          {detail.participant ? <ParticipantSection person={detail.participant} /> : null}
          {detail.participant?.sensitive ? <SensitiveSection sensitive={detail.participant.sensitive} /> : null}
          <DocumentsSection detail={detail} />
          <DuplicatesSection detail={detail} />
        </div>
        <div className="space-y-6 lg:sticky lg:top-6">
          <ReviewPanel detail={detail} />
          <HistorySection detail={detail} />
        </div>
      </div>
    </>
  );
}

export default function AdminRegistrationPage({ params }: PageProps<"/admin/registrations/[id]">) {
  return (
    <>
      <Link
        href="/admin/registrations"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-forest-800 underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden /> All registrations
      </Link>
      <Suspense fallback={<PanelSkeleton rows={8} />}>
        <RegistrationReview params={params} />
      </Suspense>
    </>
  );
}
