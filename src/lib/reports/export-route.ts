import "server-only";
import { connection } from "next/server";
import { writeAudit } from "@/lib/audit";
import { getCurrentUser, type CurrentUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { clientIpHash } from "@/lib/request";
import { exportResponse, parseExportFormat, renderTable, type ExportFormat, type ExportTable } from "@/lib/reports/table-export";

/** Downloads per user and scope within the window: generous for staff, a brake on scraping. */
const EXPORT_LIMIT = 20;
const EXPORT_WINDOW_SECONDS = 10 * 60;

function plain(status: number, message: string, headers: Record<string, string> = {}): Response {
  return new Response(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", ...headers },
  });
}

export const exportNotFound = (): Response => plain(404, "Not found");
export const exportForbidden = (): Response => plain(403, "You do not have permission to download this report.");

export type ExportRequest = { ok: true; user: CurrentUser; format: ExportFormat; params: URLSearchParams } | { ok: false; response: Response };

/**
 * Common checks for report downloads: a signed-in user who is not on a temporary
 * password, a known format and the per-user rate limit. Authorisation for the
 * specific report stays with the caller.
 */
export async function openExportRequest(request: Request, scope: string): Promise<ExportRequest> {
  await connection();
  const user = await getCurrentUser();
  if (!user) return { ok: false, response: plain(401, "Please sign in to download this report.") };
  if (user.mustChangePassword) return { ok: false, response: plain(403, "Change your temporary password before downloading reports.") };

  const params = new URL(request.url).searchParams;
  const format = parseExportFormat(params.get("format"));
  if (!format) return { ok: false, response: plain(400, "Choose a format: xlsx or pdf.") };

  const limit = await rateLimit(`export:${scope}:${user.id}`, EXPORT_LIMIT, EXPORT_WINDOW_SECONDS);
  if (!limit.allowed) {
    return {
      ok: false,
      response: plain(429, "Too many downloads. Please wait a few minutes and try again.", { "Retry-After": String(limit.retryAfterSeconds) }),
    };
  }
  return { ok: true, user, format, params };
}

/** Renders the table, records the download in the audit log and returns the file. */
export async function sendExport(
  user: CurrentUser,
  table: ExportTable,
  format: ExportFormat,
  options: { fileBase: string; entityType: string; entityId: string | null; filters?: Record<string, unknown> },
): Promise<Response> {
  const body = await renderTable(table, format);
  await writeAudit({
    actorId: user.id,
    action: "report.exported",
    entityType: options.entityType,
    entityId: options.entityId,
    summary: `${table.title} exported as ${format.toUpperCase()} (${table.rows.length} rows)`,
    after: { format, rows: table.rows.length, filters: options.filters ?? null },
    ipHash: await clientIpHash(),
  });
  return exportResponse(body, format, options.fileBase);
}
