/** Public URL of a stored file. Access rules are enforced by the /api/files route. */
export function fileUrl(fileId: string): string;
export function fileUrl(fileId: string | null | undefined): string | null;
export function fileUrl(fileId: string | null | undefined): string | null {
  return fileId ? `/api/files/${fileId}` : null;
}
