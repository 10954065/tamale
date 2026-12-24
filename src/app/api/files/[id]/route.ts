import { connection } from "next/server";
import { db } from "@/lib/db";
import { canReadFile } from "@/lib/files/access";
import { storage } from "@/lib/storage";

const ID_PATTERN = /^[a-z0-9]{20,40}$/;
const INLINE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "application/pdf"]);

function notFound(): Response {
  return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
}

/**
 * Serves stored files after an access check. Unknown and forbidden files both return
 * 404 so the existence of private files is not revealed.
 */
export async function GET(_request: Request, { params }: RouteContext<"/api/files/[id]">): Promise<Response> {
  await connection();
  const { id } = await params;
  if (!ID_PATTERN.test(id)) return notFound();

  const file = await db.fileUpload.findUnique({
    where: { id },
    select: { id: true, storageKey: true, visibility: true, purpose: true, uploadedById: true, mimeType: true, originalName: true, deletedAt: true },
  });
  if (!file || file.deletedAt) return notFound();
  if (!(await canReadFile(file))) return notFound();

  const body = await storage().get(file.storageKey);
  if (!body) return notFound();

  const isPublic = file.visibility === "PUBLIC";
  const disposition = INLINE_TYPES.has(file.mimeType) ? "inline" : "attachment";
  const safeName = file.originalName.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "file";

  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": INLINE_TYPES.has(file.mimeType) ? file.mimeType : "application/octet-stream",
      "Content-Length": String(body.length),
      "Content-Disposition": `${disposition}; filename="${safeName}"`,
      // File ids are immutable: a replaced logo or photo gets a new id.
      "Cache-Control": isPublic ? "public, max-age=31536000, immutable" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}
