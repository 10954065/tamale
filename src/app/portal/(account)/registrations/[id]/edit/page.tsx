import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, FileX2 } from "lucide-react";
import { LinkButton, OrganiserNote, PanelSkeleton, PortalHeader } from "@/components/portal/portal-ui";
import { ParticipantRegistrationForm } from "@/components/registration/participant-form";
import { participantFormRules } from "@/components/registration/participant-form-loader";
import { Notice } from "@/components/registration/registration-page";
import { TeamRegistrationForm } from "@/components/registration/team-form";
import { requireUser } from "@/lib/auth/session";
import { formatPhone } from "@/lib/phone";
import { REGISTRATION_KIND_LABEL } from "@/lib/status-labels";
import { getCurrentEdition } from "@/lib/tournament";
import { loadEditableRegistration, type EditableRegistration } from "@/services/registrations/editing";

export const metadata: Metadata = { title: "Correct an application", robots: { index: false } };

const RECORD_ID = /^[a-z0-9]{20,40}$/;

type Params = PageProps<"/portal/registrations/[id]/edit">["params"];

function CannotEdit() {
  return (
    <Notice
      icon={<FileX2 className="size-6" />}
      title="This application cannot be corrected"
      actions={<LinkButton href="/portal/registrations">Back to registrations</LinkButton>}
    >
      Only applications the organisers have sent back for correction can be edited, and only by the person who submitted them (or, for a team,
      its manager).
    </Notice>
  );
}

function CorrectionSummary({ editable }: { editable: EditableRegistration }) {
  return (
    <section className="space-y-3 rounded-xl border border-sand-300 bg-white p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-charcoal-500">
        {REGISTRATION_KIND_LABEL[editable.kind]} registration ·{" "}
        <span className="font-mono normal-case tracking-normal text-charcoal-700">{editable.reference}</span>
      </p>
      {editable.correctionNotes ? (
        <OrganiserNote tone="attention" title="What the organisers asked you to change">
          {editable.correctionNotes}
        </OrganiserNote>
      ) : null}
      <p className="text-sm text-charcoal-700">
        Your saved details are filled in below. Change what was asked, then resubmit. Leave a file field empty to keep the file already on record.
      </p>
    </section>
  );
}

async function EditLoader({ params }: { params: Params }) {
  const { id } = await params;
  if (!RECORD_ID.test(id)) notFound();
  const user = await requireUser(`/portal/registrations/${id}/edit`);
  const [editable, edition] = await Promise.all([loadEditableRegistration(user, id), getCurrentEdition()]);
  if (!editable || !edition) return <CannotEdit />;

  return (
    <div className="space-y-6">
      <CorrectionSummary editable={editable} />
      {editable.kind === "TEAM" ? (
        <TeamRegistrationForm
          categories={[]}
          account={{ name: user.name, email: user.email, phone: formatPhone(user.phone) }}
          edit={{ registrationId: editable.registrationId, values: editable.values, categoryName: editable.categoryName, logoUrl: editable.logoUrl }}
        />
      ) : (
        <ParticipantRegistrationForm
          kind={editable.kind}
          teams={[]}
          managedTeamIds={[]}
          isStaff={false}
          rules={participantFormRules(edition)}
          edit={{ registrationId: editable.registrationId, values: editable.values, team: editable.team, photoUrl: editable.photoUrl }}
        />
      )}
    </div>
  );
}

export default function EditRegistrationPage({ params }: PageProps<"/portal/registrations/[id]/edit">) {
  return (
    <>
      <Link
        href="/portal/registrations"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-forest-800 underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden /> Registrations
      </Link>
      <PortalHeader
        eyebrow="Applications"
        title="Correct and resubmit"
        description="Update the application with the changes the organisers asked for. It goes back into review when you resubmit."
      />
      <Suspense fallback={<PanelSkeleton rows={6} />}>
        <EditLoader params={params} />
      </Suspense>
    </>
  );
}
