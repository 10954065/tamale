import { hasPermission } from "@/lib/auth/session";
import { exportForbidden, openExportRequest, sendExport } from "@/lib/reports/export-route";
import { parseAdminListFilters, type AdminListFilters } from "@/lib/registrations/admin-filters";
import { REGISTRATION_KIND_LABEL, REGISTRATION_STATUS } from "@/lib/status-labels";
import { listAdminFilterOptions, viewableKinds } from "@/services/registrations/admin";
import { registrationExportTable } from "@/services/registrations/exports";

/** Human-readable description of the filters, printed under the report title. */
async function describeFilters(filters: AdminListFilters): Promise<string> {
  const options = filters.categoryId || filters.teamId ? await listAdminFilterOptions() : null;
  const parts = [
    filters.kind ? `Type: ${REGISTRATION_KIND_LABEL[filters.kind]}` : null,
    filters.status ? `Status: ${filters.status === "OPEN" ? "Open" : REGISTRATION_STATUS[filters.status].label}` : null,
    filters.categoryId ? `Category: ${options?.categories.find((category) => category.id === filters.categoryId)?.name ?? "unknown"}` : null,
    filters.teamId ? `Team: ${options?.teams.find((team) => team.id === filters.teamId)?.name ?? "unknown"}` : null,
    filters.q ? `Search: "${filters.q}"` : null,
  ];
  return parts.filter(Boolean).join(" · ");
}

/** Registration list as Excel or PDF, with the same filters as the admin list. Needs reports.view. */
export async function GET(request: Request): Promise<Response> {
  const opened = await openExportRequest(request, "registrations");
  if (!opened.ok) return opened.response;
  const { user, format, params } = opened;
  if (!hasPermission(user, "reports.view") || viewableKinds(user).length === 0) return exportForbidden();

  const filters = parseAdminListFilters(params);
  const table = await registrationExportTable(user, filters, await describeFilters(filters));
  const day = new Date().toISOString().slice(0, 10);
  return sendExport(user, table, format, {
    fileBase: `registrations-${day}`,
    entityType: "Report",
    entityId: "registrations",
    filters: { ...filters, page: undefined },
  });
}
