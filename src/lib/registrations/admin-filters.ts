import { RegistrationKind, RegistrationStatus } from "@/generated/prisma/enums";

/**
 * Parsing of the admin registration list's query string. Shared by the list pages
 * and the export route so an export always matches what the list shows. Anything
 * unrecognised is dropped rather than rejected: a hand-edited URL shows a wider list.
 */

export type StatusFilterValue = RegistrationStatus | "OPEN";

export interface AdminListFilters {
  kind?: RegistrationKind;
  status?: StatusFilterValue;
  categoryId?: string;
  teamId?: string;
  q?: string;
  page: number;
}

type RawParams = Record<string, string | string[] | undefined> | URLSearchParams;

const RECORD_ID = /^[a-z0-9]{20,40}$/;
const MAX_QUERY_LENGTH = 80;
const MAX_PAGE = 10_000;
const KINDS = new Set<string>(Object.values(RegistrationKind));
const STATUSES = new Set<string>(Object.values(RegistrationStatus));

function read(params: RawParams, key: string): string | undefined {
  if (params instanceof URLSearchParams) return params.get(key) ?? undefined;
  const value = params[key];
  return Array.isArray(value) ? value[0] : value;
}

function parsePage(raw: string | undefined): number {
  if (!raw || !/^\d{1,6}$/.test(raw)) return 1;
  return Math.min(Math.max(1, Number(raw)), MAX_PAGE);
}

/** Reads list filters from search params. A preset kind (e.g. the Players page) overrides the URL. */
export function parseAdminListFilters(params: RawParams, presetKind?: RegistrationKind): AdminListFilters {
  const kind = read(params, "kind");
  const status = read(params, "status");
  const categoryId = read(params, "category");
  const teamId = read(params, "team");
  const q = read(params, "q")?.trim().slice(0, MAX_QUERY_LENGTH);
  return {
    kind: presetKind ?? (kind && KINDS.has(kind) ? (kind as RegistrationKind) : undefined),
    status: status === "OPEN" || (status && STATUSES.has(status)) ? (status as StatusFilterValue) : undefined,
    categoryId: categoryId && RECORD_ID.test(categoryId) ? categoryId : undefined,
    teamId: teamId && RECORD_ID.test(teamId) ? teamId : undefined,
    q: q || undefined,
    page: parsePage(read(params, "page")),
  };
}

/**
 * Query string for a filter set, with optional overrides. `page` is left out when it
 * is 1, and `kind` when the page presets it, so URLs stay short.
 */
export function adminListQuery(
  filters: AdminListFilters,
  overrides: Partial<AdminListFilters> = {},
  options: { omitKind?: boolean } = {},
): string {
  const merged = { ...filters, ...overrides };
  const query = new URLSearchParams();
  if (merged.kind && !options.omitKind) query.set("kind", merged.kind);
  if (merged.status) query.set("status", merged.status);
  if (merged.categoryId) query.set("category", merged.categoryId);
  if (merged.teamId) query.set("team", merged.teamId);
  if (merged.q) query.set("q", merged.q);
  if (merged.page > 1) query.set("page", String(merged.page));
  const text = query.toString();
  return text ? `?${text}` : "";
}
