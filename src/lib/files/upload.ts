import "server-only";
import { createHash, randomUUID } from "node:crypto";
import sharp from "sharp";
import type { FilePurpose, FileVisibility } from "@/generated/prisma/enums";
import { fieldError } from "@/lib/actions";
import { db } from "@/lib/db";
import { formatBytes } from "@/lib/format";
import { storage, storageKeyFor } from "@/lib/storage";
import { UPLOAD_RULES, type DetectedType, type UploadKind } from "@/lib/files/upload-rules";

export { UPLOAD_RULES, acceptAttribute, type DetectedType, type UploadKind } from "@/lib/files/upload-rules";

const MAX_INPUT_PIXELS = 50_000_000;

/** Identifies a file by its leading bytes; the browser-supplied type and name are not trusted. */
export function detectFileType(bytes: Uint8Array): DetectedType | null {
  const startsWith = (signature: number[], offset = 0) => signature.every((byte, index) => bytes[offset + index] === byte);
  if (startsWith([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  if (startsWith([0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";
  return null;
}

/** A form file input that was actually filled in (browsers send an empty File otherwise). */
export function submittedFile(value: FormDataEntryValue | null): File | null {
  return value instanceof File && value.size > 0 ? value : null;
}

/** The file name shown back to staff: no path, no control characters, bounded length. */
export function cleanFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 120);
  return cleaned || "upload";
}

export interface PreparedUpload {
  buffer: Buffer;
  mimeType: DetectedType;
  extension: "jpg" | "png" | "pdf";
  width: number | null;
  height: number | null;
  originalName: string;
}

/**
 * Validates an uploaded file against the rules for its kind and normalises images:
 * applies the camera orientation, strips metadata (location, device) and bounds the
 * size. Problems are reported as a field error on `field`.
 */
export async function prepareUpload(file: File, kind: UploadKind, field: string): Promise<PreparedUpload> {
  const rule = UPLOAD_RULES[kind];
  if (file.size > rule.maxBytes) throw fieldError(field, `The file is too large. The limit is ${formatBytes(rule.maxBytes)}.`);

  const input = Buffer.from(await file.arrayBuffer());
  const type = detectFileType(input);
  if (!type || !rule.accepts.includes(type)) throw fieldError(field, `Upload ${rule.describe}.`);

  const originalName = cleanFileName(file.name);
  if (type === "application/pdf") {
    return { buffer: input, mimeType: type, extension: "pdf", width: null, height: null, originalName };
  }

  try {
    const pipeline = sharp(input, { failOn: "warning", limitInputPixels: MAX_INPUT_PIXELS, autoOrient: true }).resize(
      rule.maxDimension,
      rule.maxDimension,
      { fit: "inside", withoutEnlargement: true },
    );
    const output =
      rule.imageOutput === "png"
        ? pipeline.png({ compressionLevel: 9 })
        : pipeline.flatten({ background: "#ffffff" }).jpeg({ quality: 85, mozjpeg: true });
    const { data, info } = await output.toBuffer({ resolveWithObject: true });
    return {
      buffer: data,
      mimeType: rule.imageOutput === "png" ? "image/png" : "image/jpeg",
      extension: rule.imageOutput === "png" ? "png" : "jpg",
      width: info.width,
      height: info.height,
      originalName,
    };
  } catch {
    throw fieldError(field, "This image could not be read. Try saving it again as a JPEG or PNG.");
  }
}

const FOLDER: Record<FilePurpose, string> = {
  TOURNAMENT_LOGO: "branding",
  TEAM_LOGO: "team-logos",
  PARTICIPANT_PHOTO: "participant-photos",
  REGISTRATION_DOCUMENT: "registration-documents",
  SPONSOR_LOGO: "sponsors",
  NEWS_IMAGE: "news",
  GALLERY_IMAGE: "gallery",
  SITE_IMAGE: "site",
  GENERATED_PDF: "generated",
};

/** Stores a prepared upload and records it. Returns the new file id. */
export async function saveUpload(
  upload: PreparedUpload,
  options: { purpose: FilePurpose; visibility: FileVisibility; uploadedById: string },
): Promise<string> {
  const objectId = randomUUID().replace(/-/g, "");
  const storageKey = storageKeyFor(options.visibility, FOLDER[options.purpose], objectId, upload.extension);
  await storage().put(storageKey, upload.buffer, upload.mimeType);
  try {
    const record = await db.fileUpload.create({
      data: {
        storageKey,
        visibility: options.visibility,
        purpose: options.purpose,
        originalName: upload.originalName,
        mimeType: upload.mimeType,
        sizeBytes: upload.buffer.length,
        width: upload.width,
        height: upload.height,
        sha256: createHash("sha256").update(upload.buffer).digest("hex"),
        uploadedById: options.uploadedById,
      },
      select: { id: true },
    });
    return record.id;
  } catch (error) {
    await storage().remove(storageKey).catch(() => undefined);
    throw error;
  }
}

/**
 * Removes uploads that were stored for a submission that then failed, so abandoned
 * personal documents do not linger in storage. Failures are logged, never thrown.
 */
export async function discardUploads(fileIds: readonly string[]): Promise<void> {
  if (fileIds.length === 0) return;
  try {
    const files = await db.fileUpload.findMany({ where: { id: { in: [...fileIds] } }, select: { id: true, storageKey: true } });
    await Promise.all(files.map((file) => storage().remove(file.storageKey)));
    await db.fileUpload.deleteMany({ where: { id: { in: files.map((file) => file.id) } } });
  } catch (error) {
    console.error("[upload] could not discard abandoned uploads", error);
  }
}
