import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, CopyCheck, FileClock, FileSpreadsheet, FileText, Inbox, Search } from "lucide-react";
import { EmptyState } from "@/components/public/states";
import { PanelSkeleton, PortalHeader, StatusBadge } from "@/components/portal/portal-ui";
import type { RegistrationKind, RegistrationStatus } from "@/generated/prisma/enums";
import { hasPermission, requirePermission } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { participantRoleLabel } from "@/lib/registrations/choices";
import { adminListQuery, parseAdminListFilters, type AdminListFilters } from "@/lib/registrations/admin-filters";
import { PENDING_STATUSES } from "@/lib/registrations/workflow";
import { REGISTRATION_KIND_LABEL, REGISTRATION_STATUS } from "@/lib/status-labels";
import { cn } from "@/lib/utils";
import {
  listAdminFilterOptions,
  listRegistrationsForAdmin,
  viewableKinds,
  type AdminRegistrationRow,
  type FilterOptions,
  type RegistrationList,
} from "@/services/registrations/admin";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export interface RegistrationListPageProps {
  basePath: string;
  title: string;
  description: string;
  /** Fixes the list to one registration kind (the Teams, Players, Coaches and Officials pages). */
  presetKind?: RegistrationKind;
  searchParams: SearchParams;
}

const TAB_STATUSES: RegistrationStatus[] = [
  "PENDING_TEAM_CONFIRMATION",
  "PENDING_ADMIN_REVIEW",
  "REQUIRES_CORRECTION",
  "APPROVED",
  "REJECTED",
  "SUSPENDED",
  "WITHDRAWN",
];

const FIELD_CLASS =
  "h-10 rounded-lg border border-sand-400 bg-white px-3 text-sm text-charcoal outline-none focus-visible:border-forest-600 focus-visible:ring-3 focus-visible:ring-ring/40";

function sumCounts(counts: RegistrationList["statusCounts"], statuses?: readonly RegistrationStatus[]): number {
  return Object.entries(counts).reduce(
    (total, [status, count]) => (statuses && !statuses.includes(status as RegistrationStatus) ? total : total + (count ?? 0)),
    0,
  );
}

function StatusTabs({ basePath, filters, counts, omitKind }: { basePath: string; filters: AdminListFilters; counts: RegistrationList["statusCounts"]; omitKind: boolean }) {
  const tabs: { value: AdminListFilters["status"]; label: string; count: number }[] = [
    { value: undefined, label: "All", count: sumCounts(counts) },
    { value: "OPEN", label: "Open", count: sumCounts(counts, PENDING_STATUSES) },
    ...TAB_STATUSES.map((status) => ({ value: status, label: REGISTRATION_STATUS[status].label, count: counts[status] ?? 0 })),
  ];
  return (
    <nav aria-label="Filter by status" className="-mx-1 flex gap-1 overflow-x-auto pb-1">
      {tabs.map((tab) => {
        const selected = filters.status === tab.value;
        return (
          <Link
            key={tab.label}
            href={`${basePath}${adminListQuery(filters, { status: tab.value, page: 1 }, { omitKind })}`}
            aria-current={selected ? "page" : undefined}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              selected ? "bg-forest-800 text-cream" : "text-forest-900 hover:bg-forest-50",
            )}
          >
            {tab.label}
            <span className={cn("rounded-full px-1.5 text-xs tabular-nums", selected ? "bg-cream/20" : "bg-sand-200 text-charcoal-700")}>{tab.count}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function FilterBar({
  basePath,
  filters,
  options,
  presetKind,
  kinds,
}: {
  basePath: string;
  filters: AdminListFilters;
  options: FilterOptions;
  presetKind?: RegistrationKind;
  kinds: RegistrationKind[];
}) {
  return (
    <form method="get" action={basePath} role="search" className="flex flex-wrap items-end gap-3">
      {filters.status ? <input type="hidden" name="status" value={filters.status} /> : null}
      <label className="grid min-w-56 flex-1 gap-1 text-xs font-semibold uppercase tracking-wider text-charcoal-500">
        Search
        <span className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-charcoal-500" aria-hidden />
          <input
            type="search"
            name="q"
            defaultValue={filters.q}
            maxLength={80}
            placeholder="Name, reference or team"
            className={cn(FIELD_CLASS, "w-full pl-9 normal-case tracking-normal")}
          />
        </span>
      </label>
      {!presetKind && kinds.length > 1 ? (
        <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-charcoal-500">
          Type
          <select name="kind" defaultValue={filters.kind ?? ""} className={cn(FIELD_CLASS, "normal-case tracking-normal")}>
            <option value="">All types</option>
            {kinds.map((kind) => (
              <option key={kind} value={kind}>
                {REGISTRATION_KIND_LABEL[kind]}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-charcoal-500">
        Category
        <select name="category" defaultValue={filters.categoryId ?? ""} className={cn(FIELD_CLASS, "normal-case tracking-normal")}>
          <option value="">All categories</option>
          {options.categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </label>
      {presetKind !== "TEAM" ? (
        <label className="grid gap-1 text-xs font-semibold uppercase tracking-wider text-charcoal-500">
          Team
          <select name="team" defaultValue={filters.teamId ?? ""} className={cn(FIELD_CLASS, "max-w-60 normal-case tracking-normal")}>
            <option value="">All teams</option>
            {options.teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name} · {team.categoryName}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <button
        type="submit"
        className="h-10 rounded-lg bg-forest-800 px-4 font-display text-sm font-bold uppercase tracking-wide text-cream transition-colors outline-none hover:bg-forest-700 focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        Apply
      </button>
      <Link href={basePath} className="h-10 content-center px-2 text-sm font-semibold text-forest-800 underline-offset-4 hover:underline">
        Clear
      </Link>
    </form>
  );
}

function RowFlags({ row }: { row: AdminRegistrationRow }) {
  if (row.openDuplicates === 0 && row.pendingDocuments === 0) return null;
  return (
    <span className="mt-1 flex flex-wrap gap-2 text-xs font-semibold">
      {row.openDuplicates > 0 ? (
        <span className="inline-flex items-center gap-1 text-danger">
          <CopyCheck className="size-3.5" aria-hidden /> Possible duplicate
        </span>
      ) : null}
      {row.pendingDocuments > 0 ? (
        <span className="inline-flex items-center gap-1 text-[#8a5a12]">
          <FileClock className="size-3.5" aria-hidden /> {row.pendingDocuments} to check
        </span>
      ) : null}
    </span>
  );
}

function RegistrationTable({ rows, showKind }: { rows: AdminRegistrationRow[]; showKind: boolean }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-sand-300 bg-white">
      <table className="w-full min-w-200 text-left text-sm">
        <caption className="sr-only">Registrations</caption>
        <thead className="bg-cream-50">
          <tr className="text-xs uppercase tracking-wider text-charcoal-500">
            <th scope="col" className="px-4 py-3 font-semibold">
              Name
            </th>
            {showKind ? (
              <th scope="col" className="px-4 py-3 font-semibold">
                Type
              </th>
            ) : null}
            <th scope="col" className="px-4 py-3 font-semibold">
              Team / category
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              Status
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              Submitted
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-sand-200">
          {rows.map((row) => (
            <tr key={row.id} className="transition-colors hover:bg-cream-50/70">
              <th scope="row" className="px-4 py-3 align-top font-normal">
                <Link href={`/admin/registrations/${row.id}`} className="font-semibold text-forest-900 underline-offset-4 hover:underline">
                  {row.jerseyNumber ? <span className="mr-1.5 font-display text-forest-700 tabular-nums">#{row.jerseyNumber}</span> : null}
                  {row.name}
                </Link>
                <span className="block font-mono text-xs text-charcoal-500">{row.reference}</span>
                {row.role ? <span className="block text-xs text-charcoal-700">{participantRoleLabel(row.role)}</span> : null}
                <RowFlags row={row} />
              </th>
              {showKind ? <td className="px-4 py-3 align-top text-charcoal-700">{REGISTRATION_KIND_LABEL[row.kind]}</td> : null}
              <td className="px-4 py-3 align-top text-charcoal-700">
                {row.teamName ? <span className="block">{row.teamName}</span> : null}
                <span className="text-xs text-charcoal-500">{row.categoryName ?? "—"}</span>
              </td>
              <td className="px-4 py-3 align-top">
                <StatusBadge meta={REGISTRATION_STATUS[row.status]} />
              </td>
              <td className="px-4 py-3 align-top whitespace-nowrap text-charcoal-700">{row.submittedAt ? formatDate(row.submittedAt) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Pagination({ basePath, filters, list, omitKind }: { basePath: string; filters: AdminListFilters; list: RegistrationList; omitKind: boolean }) {
  if (list.pageCount <= 1) return null;
  const link = (page: number) => `${basePath}${adminListQuery(filters, { page }, { omitKind })}`;
  const linkClass =
    "inline-flex h-9 items-center gap-1 rounded-lg border border-sand-300 bg-white px-3 text-sm font-semibold text-forest-900 hover:bg-forest-50";
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-3">
      <p className="text-sm text-charcoal-500">
        Page {list.page} of {list.pageCount}
      </p>
      <div className="flex gap-2">
        {list.page > 1 ? (
          <Link href={link(list.page - 1)} className={linkClass} rel="prev">
            <ChevronLeft className="size-4" aria-hidden /> Previous
          </Link>
        ) : null}
        {list.page < list.pageCount ? (
          <Link href={link(list.page + 1)} className={linkClass} rel="next">
            Next <ChevronRight className="size-4" aria-hidden />
          </Link>
        ) : null}
      </div>
    </nav>
  );
}

function ExportLinks({ filters }: { filters: AdminListFilters }) {
  const query = adminListQuery(filters, { page: 1 });
  const base = `/api/admin/registrations/export${query ? `${query}&` : "?"}`;
  const linkClass = "inline-flex items-center gap-1.5 text-sm font-semibold text-forest-800 underline-offset-4 hover:underline";
  return (
    <div className="flex flex-wrap items-center gap-4">
      <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-500">Export this list</span>
      <a href={`${base}format=xlsx`} className={linkClass}>
        <FileSpreadsheet className="size-4" aria-hidden /> Excel
      </a>
      <a href={`${base}format=pdf`} className={linkClass}>
        <FileText className="size-4" aria-hidden /> PDF
      </a>
    </div>
  );
}

async function RegistrationListBody({ basePath, presetKind, searchParams }: Omit<RegistrationListPageProps, "title" | "description">) {
  const permission = presetKind === "TEAM" ? "teams.view" : presetKind ? "participants.view" : ["teams.view" as const, "participants.view" as const];
  const viewer = await requirePermission(permission, basePath);
  const filters = parseAdminListFilters(await searchParams, presetKind);
  const [list, options] = await Promise.all([listRegistrationsForAdmin(viewer, filters), listAdminFilterOptions()]);
  const kinds = viewableKinds(viewer);
  const omitKind = Boolean(presetKind);
  const filtered = Boolean(filters.q || filters.categoryId || filters.teamId || filters.status || (!presetKind && filters.kind));

  return (
    <div className="space-y-5">
      <StatusTabs basePath={basePath} filters={filters} counts={list.statusCounts} omitKind={omitKind} />
      <FilterBar basePath={basePath} filters={filters} options={options} presetKind={presetKind} kinds={kinds} />
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sand-300 pt-4">
        <p className="text-sm text-charcoal-700" role="status">
          {list.total} {list.total === 1 ? "registration" : "registrations"}
          {filtered ? " match these filters" : ""}
        </p>
        {hasPermission(viewer, "reports.view") && list.total > 0 ? <ExportLinks filters={filters} /> : null}
      </div>
      {list.rows.length > 0 ? (
        <RegistrationTable rows={list.rows} showKind={!presetKind && !filters.kind} />
      ) : (
        <EmptyState
          icon={<Inbox className="size-6" aria-hidden />}
          title={filtered ? "Nothing matches these filters" : "No registrations yet"}
          description={filtered ? "Try a different status or clear the search." : "Applications appear here as soon as they are submitted."}
        />
      )}
      <Pagination basePath={basePath} filters={filters} list={list} omitKind={omitKind} />
    </div>
  );
}

/** Shared registration list used by the Registrations, Teams, Players, Coaches and Officials pages. */
export function RegistrationListPage({ basePath, title, description, presetKind, searchParams }: RegistrationListPageProps) {
  return (
    <>
      <PortalHeader eyebrow="Registration" title={title} description={description} />
      <Suspense fallback={<PanelSkeleton rows={8} />}>
        <RegistrationListBody basePath={basePath} presetKind={presetKind} searchParams={searchParams} />
      </Suspense>
    </>
  );
}
