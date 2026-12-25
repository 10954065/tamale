import Link from "next/link";
import type { ReactNode } from "react";
import { CalendarClock, FileText } from "lucide-react";
import { OrganiserNote, StatusBadge } from "@/components/portal/portal-ui";
import { formatDate, formatDateTime, pluralize } from "@/lib/format";
import { markNotificationReadAction } from "@/lib/notifications/actions";
import {
  ACCREDITATION_STATUS,
  APPROVAL_ACTION_LABEL,
  REGISTRATION_KIND_LABEL,
  REGISTRATION_STATUS,
} from "@/lib/status-labels";
import { cn } from "@/lib/utils";
import type { PortalNotification } from "@/services/portal/notifications";
import type { MyAccreditation, MyRegistration } from "@/services/portal/records";

export function RegistrationCard({
  registration,
  showHistory = false,
  actions,
}: {
  registration: MyRegistration;
  showHistory?: boolean;
  /** Controls for the applicant (edit, withdraw), rendered under the notes. */
  actions?: ReactNode;
}) {
  const meta = REGISTRATION_STATUS[registration.status];
  const context = [registration.teamName, registration.categoryName].filter(Boolean).join(" · ");
  return (
    <article className="rounded-xl border border-sand-300 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-charcoal-500">
            {REGISTRATION_KIND_LABEL[registration.kind]} registration ·{" "}
            <span className="font-mono normal-case tracking-normal text-charcoal-700">{registration.reference}</span>
          </p>
          <h3 className="mt-1 truncate font-display text-xl font-bold uppercase text-forest-900">{registration.subject}</h3>
          {context ? <p className="text-sm text-charcoal-500">{context}</p> : null}
        </div>
        <StatusBadge meta={meta} />
      </div>

      <p className="mt-3 text-sm text-charcoal-700">{meta.guidance}</p>
      {registration.correctionNotes ? (
        <div className="mt-3">
          <OrganiserNote tone="attention" title="What the organisers asked you to change">
            {registration.correctionNotes}
          </OrganiserNote>
        </div>
      ) : null}
      {registration.rejectionReason ? (
        <div className="mt-3">
          <OrganiserNote tone="danger" title="Reason given">
            {registration.rejectionReason}
          </OrganiserNote>
        </div>
      ) : null}
      {actions ? <div className="mt-4 flex flex-wrap items-center gap-2">{actions}</div> : null}

      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-sand-200 pt-3 text-xs text-charcoal-500">
        <span>Submitted {registration.submittedAt ? formatDate(registration.submittedAt) : "— not yet"}</span>
        <span>Last update {formatDate(registration.updatedAt)}</span>
        <span className="inline-flex items-center gap-1">
          <FileText className="size-3.5" aria-hidden /> {pluralize(registration.documentCount, "document")}
        </span>
      </div>

      {showHistory && registration.history.length > 0 ? (
        <ol className="mt-4 space-y-2 border-l-2 border-sand-300 pl-4">
          {registration.history.map((step, index) => (
            <li key={`${step.action}-${index}`} className="relative text-sm">
              <span className="absolute left-[-1.4rem] top-1.5 size-2.5 rounded-full bg-gold-500 ring-2 ring-white" aria-hidden />
              <span className="font-semibold text-charcoal">{APPROVAL_ACTION_LABEL[step.action]}</span>
              <span className="text-charcoal-500"> · {formatDateTime(step.at)}</span>
            </li>
          ))}
        </ol>
      ) : null}
    </article>
  );
}

const HEX_COLOUR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/** Category colours are admin-entered: only plain hex values reach inline styles. */
function safeColour(value: string, fallback: string): string {
  return HEX_COLOUR.test(value) ? value : fallback;
}

export function AccreditationCard({
  accreditation,
  zoneNames,
}: {
  accreditation: MyAccreditation;
  zoneNames: Record<string, string>;
}) {
  const meta = ACCREDITATION_STATUS[accreditation.status];
  const valid =
    accreditation.validFrom || accreditation.validUntil
      ? `${formatDate(accreditation.validFrom)} – ${formatDate(accreditation.validUntil)}`
      : "Tournament duration";
  return (
    <article className={cn("overflow-hidden rounded-xl border bg-white", accreditation.status === "ACTIVE" ? "border-sand-300" : "border-danger/30")}>
      <div
        className="flex items-center justify-between px-5 py-3"
        style={{
          backgroundColor: safeColour(accreditation.category.color, "#174C3C"),
          color: safeColour(accreditation.category.textColor, "#FFFFFF"),
        }}
      >
        <span className="font-display text-2xl font-extrabold uppercase tracking-wider">{accreditation.category.badgeLabel}</span>
        <span className="font-mono text-sm font-semibold">{accreditation.number}</span>
      </div>
      <div className="space-y-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-display text-xl font-bold uppercase text-forest-900">{accreditation.holderName}</p>
            <p className="text-sm text-charcoal-500">
              {[accreditation.category.name, accreditation.teamName].filter(Boolean).join(" · ")}
            </p>
          </div>
          <StatusBadge meta={meta} />
        </div>
        <p className="text-sm text-charcoal-700">{meta.guidance}</p>
        {accreditation.zones.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5" aria-label="Access zones">
            {accreditation.zones.map((zone) => (
              <li key={zone} className="rounded-md bg-forest-900 px-2 py-0.5 text-xs font-semibold text-cream">
                <span className="font-mono text-gold-400">{zone}</span> {zoneNames[zone] ?? ""}
              </li>
            ))}
          </ul>
        ) : null}
        <p className="flex items-center gap-1.5 text-xs text-charcoal-500">
          <CalendarClock className="size-3.5" aria-hidden /> Valid: {valid}
          {accreditation.issueNumber > 1 ? ` · Replacement no. ${accreditation.issueNumber}` : ""}
        </p>
      </div>
    </article>
  );
}

export function NotificationItem({ notification }: { notification: PortalNotification }) {
  const unread = !notification.readAt;
  return (
    <li className={cn("flex gap-3 rounded-lg px-3 py-3", unread ? "bg-gold-500/8" : "")}>
      <span
        className={cn("mt-1.5 size-2 shrink-0 rounded-full", unread ? "bg-gold-600" : "bg-sand-400")}
        aria-label={unread ? "Unread" : "Read"}
        role="img"
      />
      <div className="min-w-0 flex-1">
        <p className={cn("text-sm text-charcoal", unread && "font-semibold")}>{notification.title}</p>
        <p className="mt-0.5 line-clamp-3 text-sm text-charcoal-500">{notification.body}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          <time dateTime={notification.createdAt.toISOString()} className="text-charcoal-500">
            {formatDateTime(notification.createdAt)}
          </time>
          {notification.link ? (
            <Link href={notification.link} className="font-semibold text-forest-700 hover:underline">
              Open
            </Link>
          ) : null}
          {unread ? (
            <form action={markNotificationReadAction}>
              <input type="hidden" name="id" value={notification.id} />
              <button type="submit" className="font-semibold text-charcoal-500 hover:text-forest-800 hover:underline">
                Mark as read
              </button>
            </form>
          ) : null}
        </div>
      </div>
    </li>
  );
}
