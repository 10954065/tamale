import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Bell } from "lucide-react";
import { EmptyState } from "@/components/public/states";
import { NotificationItem } from "@/components/portal/portal-cards";
import { PanelSkeleton, PortalHeader } from "@/components/portal/portal-ui";
import { requireUser } from "@/lib/auth/session";
import { pluralize } from "@/lib/format";
import { markAllNotificationsReadAction } from "@/lib/notifications/actions";
import { firstParam } from "@/lib/search-params";
import { listNotificationsPage } from "@/services/portal/notifications";

export const metadata: Metadata = { title: "Notifications" };

type SearchParams = PageProps<"/portal/notifications">["searchParams"];

function pageHref(page: number): string {
  return page <= 1 ? "/portal/notifications" : `/portal/notifications?page=${page}`;
}

function parsePage(value: string | undefined): number {
  const page = Number.parseInt(value ?? "1", 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

function Pagination({ page, pageCount }: { page: number; pageCount: number }) {
  const linkClass = "font-semibold text-forest-700 hover:underline";
  return (
    <nav aria-label="Notification pages" className="mt-4 flex items-center justify-between border-t border-sand-200 px-2 pt-3 text-sm">
      {page > 1 ? (
        <Link href={pageHref(page - 1)} className={linkClass}>
          ← Newer
        </Link>
      ) : (
        <span />
      )}
      <span className="text-charcoal-500">
        Page {page} of {pageCount}
      </span>
      {page < pageCount ? (
        <Link href={pageHref(page + 1)} className={linkClass}>
          Older →
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

async function NotificationList({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const result = await listNotificationsPage(user.id, parsePage(firstParam((await searchParams).page)));

  if (result.total === 0) {
    return (
      <EmptyState
        icon={<Bell className="size-6" aria-hidden />}
        title="No notifications"
        description="Updates about your registrations, accreditation and matches will appear here."
      />
    );
  }

  const summary =
    result.unread > 0 ? `${result.unread} unread of ${result.total}` : `${pluralize(result.total, "notification")}, all read`;
  return (
    <div className="rounded-xl border border-sand-300 bg-white p-3 sm:p-4">
      <div className="mb-2 flex items-center justify-between gap-3 px-2">
        <p className="text-sm text-charcoal-500">{summary}</p>
        {result.unread > 0 ? (
          <form action={markAllNotificationsReadAction}>
            <button type="submit" className="text-sm font-semibold text-forest-700 hover:underline">
              Mark all as read
            </button>
          </form>
        ) : null}
      </div>
      <ul className="space-y-1">
        {result.items.map((notification) => (
          <NotificationItem key={notification.id} notification={notification} />
        ))}
      </ul>
      {result.pageCount > 1 ? <Pagination page={result.page} pageCount={result.pageCount} /> : null}
    </div>
  );
}

export default function PortalNotificationsPage({ searchParams }: PageProps<"/portal/notifications">) {
  return (
    <>
      <PortalHeader
        eyebrow="Updates"
        title="Notifications"
        description="Messages from the organisers about your registrations, accreditation and the competition."
      />
      <Suspense fallback={<PanelSkeleton rows={5} />}>
        <NotificationList searchParams={searchParams} />
      </Suspense>
    </>
  );
}
