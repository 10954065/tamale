import { exportNotFound, openExportRequest, sendExport } from "@/lib/reports/export-route";
import { rosterExportTable } from "@/services/registrations/exports";

const ID_PATTERN = /^[a-z0-9]{20,40}$/;

/**
 * A team's roster as Excel or PDF, for its managers (and staff with teams.view).
 * Other teams return 404, the same as a team that does not exist.
 */
export async function GET(request: Request, { params }: RouteContext<"/api/portal/teams/[teamId]/roster">): Promise<Response> {
  const { teamId } = await params;
  if (!ID_PATTERN.test(teamId)) return exportNotFound();
  const opened = await openExportRequest(request, "roster");
  if (!opened.ok) return opened.response;
  const { user, format } = opened;

  const table = await rosterExportTable(user, teamId);
  if (!table) return exportNotFound();
  return sendExport(user, table, format, {
    // exportResponse turns the title ("Team name: team roster") into a safe file name.
    fileBase: table.title,
    entityType: "Team",
    entityId: teamId,
  });
}
