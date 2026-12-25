import Link from "next/link";
import type { ReactNode } from "react";
import { CopyCheck, ExternalLink, FileText, FileWarning, Lock, ShieldAlert, UserRound } from "lucide-react";
import { DetailList, OrganiserNote, Panel, StatusBadge } from "@/components/portal/portal-ui";
import { formatBytes, formatDate, formatDateTime, humanize } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { ID_TYPE_LABEL, MEDIA_TYPE_LABEL, participantRoleLabel } from "@/lib/registrations/choices";
import { DOCUMENT_BLOCKER_MESSAGE, documentApprovalBlocker } from "@/lib/registrations/workflow";
import { APPROVAL_ACTION_LABEL, DOCUMENT_STATUS, DOCUMENT_TYPE_LABEL, REGISTRATION_KIND_LABEL, REGISTRATION_STATUS } from "@/lib/status-labels";
import type {
  AdminDuplicate,
  AdminParticipantDetail,
  AdminRegistrationDetail,
  AdminTeamDetail,
  SensitiveDetails,
} from "@/services/registrations/admin";
import { DocumentReviewForm, DuplicateReviewForm, ReviewDecisionForm } from "./review-forms";

const DETAIL_LABEL: Record<string, string> = {
  refereeGrade: "Referee grade",
  mediaOutlet: "Media outlet",
  mediaType: "Media type",
  pressCardNumber: "Press card number",
  department: "Department",
  title: "Title",
  portfolio: "Portfolio",
};

function detailValue(key: string, value: string): string {
  if (key === "mediaType" && value in MEDIA_TYPE_LABEL) return MEDIA_TYPE_LABEL[value as keyof typeof MEDIA_TYPE_LABEL];
  return value;
}

function Thumbnail({ url, alt, fallback }: { url: string | null; alt: string; fallback: ReactNode }) {
  if (!url) {
    return <span className="flex size-24 shrink-0 items-center justify-center rounded-xl bg-sand-200 text-charcoal-500">{fallback}</span>;
  }
  // eslint-disable-next-line @next/next/no-img-element -- private files are served by an authenticated route, not the image optimiser
  return <img src={url} alt={alt} width={96} height={96} className="size-24 shrink-0 rounded-xl border border-sand-300 bg-white object-cover" />;
}

export function DetailHeading({ detail }: { detail: AdminRegistrationDetail }) {
  const name = detail.team?.name ?? detail.participant?.name ?? detail.reference;
  const photo = detail.team ? detail.team.logoUrl : (detail.participant?.photoUrl ?? null);
  return (
    <header className="mb-8 flex flex-wrap items-start gap-5">
      <Thumbnail url={photo} alt={detail.team ? `${name} crest` : `Photo of ${name}`} fallback={<UserRound className="size-8" aria-hidden />} />
      <div className="min-w-0 flex-1">
        <p className="font-display text-xs font-bold uppercase tracking-[0.3em] text-gold-700">{REGISTRATION_KIND_LABEL[detail.kind]} registration</p>
        <h1 className="mt-1 text-3xl font-extrabold uppercase leading-none text-forest-900 sm:text-4xl">{name}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-charcoal-500">
          <span className="font-mono text-charcoal-700 select-all">{detail.reference}</span>
          <span>Submitted {detail.submittedAt ? formatDateTime(detail.submittedAt) : "—"}</span>
          {detail.submittedBy ? <span>by {detail.submittedBy.name}</span> : null}
        </p>
      </div>
      <StatusBadge meta={REGISTRATION_STATUS[detail.status]} className="text-sm" />
    </header>
  );
}

function NotesOnRecord({ detail }: { detail: AdminRegistrationDetail }) {
  const notes = [
    detail.status === "REQUIRES_CORRECTION" && detail.correctionNotes ? { title: "Corrections requested", body: detail.correctionNotes, tone: "attention" as const } : null,
    detail.status === "REJECTED" && detail.rejectionReason ? { title: "Reason for rejection", body: detail.rejectionReason, tone: "danger" as const } : null,
  ].filter((note) => note !== null);
  if (notes.length === 0) return null;
  return (
    <div className="space-y-3">
      {notes.map((note) => (
        <OrganiserNote key={note.title} tone={note.tone} title={note.title}>
          {note.body}
        </OrganiserNote>
      ))}
    </div>
  );
}

export function ReviewPanel({ detail }: { detail: AdminRegistrationDetail }) {
  if (detail.isSelfReview) {
    return (
      <Panel title="Decision">
        <p className="flex items-start gap-2 text-sm text-charcoal-700">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          You submitted, manage or are the subject of this application, so another reviewer must decide on it.
        </p>
      </Panel>
    );
  }
  const openDuplicates = detail.duplicates.filter((flag) => flag.status === "OPEN").length;
  const canApprove = detail.decisions.includes("APPROVE");
  const documentBlocker = canApprove ? documentApprovalBlocker(detail.documents) : null;
  return (
    <Panel title="Decision">
      <div className="space-y-4">
        <NotesOnRecord detail={detail} />
        {detail.decisions.length === 0 ? (
          <p className="text-sm text-charcoal-700">No decision is available while the application is {REGISTRATION_STATUS[detail.status].label.toLowerCase()}.</p>
        ) : (
          <>
            {documentBlocker ? (
              <p className="flex items-start gap-2 rounded-lg bg-warning/8 px-3 py-2 text-sm text-charcoal-700">
                <FileWarning className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                {DOCUMENT_BLOCKER_MESSAGE[documentBlocker]}
              </p>
            ) : null}
            {openDuplicates > 0 && canApprove ? (
              <p className="flex items-start gap-2 rounded-lg bg-danger/6 px-3 py-2 text-sm text-charcoal-700">
                <CopyCheck className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
                Resolve the possible duplicate below before approving.
              </p>
            ) : null}
            {/* Remounts when a document or duplicate is resolved, so an earlier "cannot approve" error does not linger. */}
            <ReviewDecisionForm
              key={`${documentBlocker ?? "documents-ready"}-${openDuplicates}`}
              registrationId={detail.id}
              kind={detail.kind}
              status={detail.status}
              decisions={detail.decisions}
            />
          </>
        )}
      </div>
    </Panel>
  );
}

export function TeamSection({ team }: { team: AdminTeamDetail }) {
  return (
    <Panel title="Team">
      <DetailList
        items={[
          { label: "Category", value: team.categoryName },
          { label: "Short name", value: team.shortName },
          { label: "Region", value: team.region },
          { label: "District", value: team.district },
          { label: "Institution", value: team.institution },
          { label: "Address", value: team.address },
          { label: "Manager", value: team.managerName },
          { label: "Manager phone", value: formatPhone(team.managerPhone) },
          { label: "Manager email", value: team.managerEmail },
          { label: "Alternate contact", value: team.altContactName ? `${team.altContactName} · ${formatPhone(team.altContactPhone)}` : null },
          { label: "Roster", value: `${team.members.players} players · ${team.members.staff} officials · ${team.members.approved} approved` },
        ]}
      />
      <p className="mt-4 text-sm">
        <Link href={`/admin/registrations?team=${team.id}`} className="font-semibold text-forest-800 underline-offset-4 hover:underline">
          See this team&apos;s player and official registrations
        </Link>
      </p>
    </Panel>
  );
}

function roleLabel(person: AdminParticipantDetail): string | null {
  if (person.player) return participantRoleLabel(person.player.position);
  return person.role ? participantRoleLabel(person.role) : null;
}

export function ParticipantSection({ person }: { person: AdminParticipantDetail }) {
  const items: { label: string; value: ReactNode }[] = [
    { label: "Role", value: roleLabel(person) },
    {
      label: "Team",
      value: person.team ? (
        <span>
          {person.team.name} · {person.team.categoryName}
          {person.team.status && person.team.status !== "APPROVED" ? (
            <span className="ml-1 text-xs text-danger">(team {REGISTRATION_STATUS[person.team.status].label.toLowerCase()})</span>
          ) : null}
        </span>
      ) : null,
    },
    ...(person.player
      ? [
          { label: "Jersey number", value: String(person.player.jerseyNumber) },
          { label: "Height", value: person.player.heightCm ? `${person.player.heightCm} cm` : null },
        ]
      : []),
    { label: "Gender", value: person.gender ? humanize(person.gender) : null },
    { label: "Nationality", value: person.nationality },
    { label: "Region", value: person.region },
    { label: "District", value: person.district },
    { label: "Organisation", value: person.organisation },
    { label: "Coaching level", value: person.coachingLevel },
    { label: "Licence number", value: person.licenceNumber },
    { label: "Qualifications", value: person.qualifications },
    ...Object.entries(person.details).map(([key, value]) => ({ label: DETAIL_LABEL[key] ?? humanize(key), value: detailValue(key, value) })),
    { label: "Linked account", value: person.linkedAccount ? "Yes, registered themselves" : "No, entered by a manager or staff" },
    { label: "Media consent", value: person.mediaConsent ? "Given" : "Not given" },
    {
      label: "Declarations",
      value: person.consents.privacy ? `Accepted ${formatDate(person.consents.privacy)}` : "Missing",
    },
  ];
  return (
    <Panel title="Applicant">
      <DetailList items={items.filter((item) => item.value !== null && item.value !== undefined && item.value !== "")} />
    </Panel>
  );
}

export function SensitiveSection({ sensitive }: { sensitive: SensitiveDetails }) {
  return (
    <section className="rounded-xl border-2 border-dashed border-gold-500/60 bg-gold-100/30 p-5">
      <h2 className="mb-1 flex items-center gap-2 font-display text-lg font-bold uppercase tracking-wide text-forest-900">
        <Lock className="size-4" aria-hidden /> Confidential details
      </h2>
      <p className="mb-4 text-xs text-charcoal-500">
        Protected under the Data Protection Act, 2012 (Act 843). Use only for eligibility checks; every view is recorded in the audit log.
      </p>
      <DetailList
        items={[
          {
            label: "Date of birth",
            value: sensitive.dateOfBirth ? `${formatDate(sensitive.dateOfBirth)}${sensitive.age !== null ? ` (${sensitive.age} at the tournament)` : ""}` : null,
          },
          { label: "Phone", value: sensitive.phone ? formatPhone(sensitive.phone) : null },
          { label: "Email", value: sensitive.email },
          { label: "Identification", value: sensitive.idType ? `${ID_TYPE_LABEL[sensitive.idType]}${sensitive.idNumber ? ` · ${sensitive.idNumber}` : ""}` : null },
          {
            label: "Emergency contact",
            value: sensitive.emergency
              ? `${sensitive.emergency.name} (${sensitive.emergency.relationship}) · ${formatPhone(sensitive.emergency.phone)}`
              : null,
          },
        ]}
      />
    </section>
  );
}

export function DocumentsSection({ detail }: { detail: AdminRegistrationDetail }) {
  return (
    <Panel title={`Documents (${detail.documents.length})`}>
      {detail.documents.length === 0 ? (
        <p className="text-sm text-charcoal-500">No documents were uploaded with this application.</p>
      ) : (
        <ul className="divide-y divide-sand-200">
          {detail.documents.map((document) => (
            <li key={document.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 font-semibold text-charcoal">
                    <FileText className="size-4 shrink-0 text-forest-700" aria-hidden />
                    {DOCUMENT_TYPE_LABEL[document.type]}
                  </p>
                  <p className="text-xs text-charcoal-500">
                    {document.originalName} · {formatBytes(document.sizeBytes)} · uploaded {formatDate(document.uploadedAt)}
                  </p>
                </div>
                <StatusBadge meta={DOCUMENT_STATUS[document.status]} />
              </div>
              {document.url ? (
                <a
                  href={document.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-forest-800 underline-offset-4 hover:underline"
                >
                  Open document <ExternalLink className="size-3.5" aria-hidden />
                </a>
              ) : (
                <p className="text-xs text-charcoal-500">Opening documents needs the confidential-details permission.</p>
              )}
              {document.notes ? <p className="text-sm text-charcoal-700">Note: {document.notes}</p> : null}
              {detail.canReviewDocuments && document.url ? <DocumentReviewForm documentId={document.id} currentStatus={document.status} /> : null}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function DuplicateItem({ flag, canReview }: { flag: AdminDuplicate; canReview: boolean }) {
  return (
    <li className="space-y-3 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-charcoal">
            {flag.other.registrationId ? (
              <Link href={`/admin/registrations/${flag.other.registrationId}`} className="text-forest-900 underline-offset-4 hover:underline">
                {flag.other.name}
              </Link>
            ) : (
              flag.other.name
            )}
            <span className="ml-2 text-xs font-normal text-charcoal-500">
              {humanize(flag.other.type)}
              {flag.other.teamName ? ` · ${flag.other.teamName}` : ""}
              {flag.other.reference ? ` · ${flag.other.reference}` : ""}
            </span>
          </p>
          <p className="text-xs text-charcoal-500">Matched on: {flag.reasons.map(humanize).join(", ")}</p>
        </div>
        <span className="flex items-center gap-2">
          <span className="rounded-full bg-danger/10 px-2 py-0.5 text-xs font-bold text-danger tabular-nums">{flag.score}% match</span>
          <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-500">{humanize(flag.status)}</span>
        </span>
      </div>
      {flag.notes ? <p className="text-sm text-charcoal-700">Finding: {flag.notes}</p> : null}
      {canReview && flag.status === "OPEN" ? <DuplicateReviewForm flagId={flag.id} /> : null}
    </li>
  );
}

export function DuplicatesSection({ detail }: { detail: AdminRegistrationDetail }) {
  if (detail.duplicates.length === 0) return null;
  return (
    <Panel title="Possible duplicates">
      <ul className="divide-y divide-sand-200">
        {detail.duplicates.map((flag) => (
          <DuplicateItem key={flag.id} flag={flag} canReview={detail.canReviewDuplicates} />
        ))}
      </ul>
    </Panel>
  );
}

export function HistorySection({ detail }: { detail: AdminRegistrationDetail }) {
  return (
    <Panel title="History">
      {detail.history.length === 0 ? (
        <p className="text-sm text-charcoal-500">No steps recorded yet.</p>
      ) : (
        <ol className="space-y-3 border-l-2 border-sand-300 pl-4">
          {detail.history.map((step) => (
            <li key={step.id} className="relative text-sm">
              <span className="absolute top-1.5 left-[-1.4rem] size-2.5 rounded-full bg-gold-500 ring-2 ring-white" aria-hidden />
              <p>
                <span className="font-semibold text-charcoal">{APPROVAL_ACTION_LABEL[step.action]}</span>
                <span className="text-charcoal-500">
                  {" "}
                  · {formatDateTime(step.at)}
                  {step.actorName ? ` · ${step.actorName}` : ""}
                </span>
              </p>
              {step.notes ? <p className="mt-0.5 whitespace-pre-line text-charcoal-700">{step.notes}</p> : null}
            </li>
          ))}
        </ol>
      )}
      {detail.reviewNotes ? (
        <p className="mt-4 border-t border-sand-200 pt-3 text-sm text-charcoal-700">
          <span className="font-semibold">Latest internal note:</span> {detail.reviewNotes}
        </p>
      ) : null}
    </Panel>
  );
}
