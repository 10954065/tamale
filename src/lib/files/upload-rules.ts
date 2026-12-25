/**
 * Upload limits shared by the server (enforcement in upload.ts) and the browser (early
 * size checks and the file inputs' accept lists). Contains no server-only code.
 */
export type DetectedType = "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
export type UploadKind = "PHOTO" | "LOGO" | "DOCUMENT";

export interface UploadRule {
  maxBytes: number;
  accepts: readonly DetectedType[];
  /** Longest edge after resizing, for images. */
  maxDimension: number;
  /** Format stored for images: JPEG for photos (badge PDFs embed it), PNG keeps logo transparency. */
  imageOutput: "jpeg" | "png";
  describe: string;
}

const MB = 1024 * 1024;

// Limits are chosen so a form with a photo and two documents (5 + 6 + 6 MB) stays
// under the 20 MB server action body limit set in next.config.ts.
export const UPLOAD_RULES: Record<UploadKind, UploadRule> = {
  PHOTO: {
    maxBytes: 5 * MB,
    accepts: ["image/jpeg", "image/png", "image/webp"],
    maxDimension: 1200,
    imageOutput: "jpeg",
    describe: "a JPEG, PNG or WebP photo",
  },
  LOGO: {
    maxBytes: 3 * MB,
    accepts: ["image/jpeg", "image/png", "image/webp"],
    maxDimension: 800,
    imageOutput: "png",
    describe: "a JPEG, PNG or WebP image",
  },
  DOCUMENT: {
    maxBytes: 6 * MB,
    accepts: ["application/pdf", "image/jpeg", "image/png"],
    maxDimension: 2400,
    imageOutput: "jpeg",
    describe: "a PDF, JPEG or PNG file",
  },
};

/** The `accept` attribute for a file input of this kind. */
export function acceptAttribute(kind: UploadKind): string {
  return UPLOAD_RULES[kind].accepts.join(",");
}
