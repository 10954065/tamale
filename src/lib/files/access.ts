import "server-only";
import type { FilePurpose, FileVisibility } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { getCurrentUser, hasPermission, type CurrentUser } from "@/lib/auth/session";

export interface FileAccessSubject {
  id: string;
  visibility: FileVisibility;
  purpose: FilePurpose;
  uploadedById: string | null;
}

/**
 * Whether the participant photo may be shown publicly: the participant gave media
 * consent, is approved, and the organisers publish player photos.
 */
async function isPublicParticipantPhoto(fileId: string): Promise<boolean> {
  const participant = await db.participant.findFirst({
    where: {
      photoFileId: fileId,
      deletedAt: null,
      mediaConsent: true,
      registration: { status: "APPROVED" },
      edition: { settings: { showPlayerPhotosPublicly: true } },
    },
    select: { id: true },
  });
  return Boolean(participant);
}

async function managesParticipantWithPhoto(user: CurrentUser, fileId: string): Promise<boolean> {
  if (user.managedTeamIds.length === 0) return false;
  const participant = await db.participant.findFirst({
    where: { photoFileId: fileId, teamId: { in: user.managedTeamIds }, deletedAt: null },
    select: { id: true },
  });
  return Boolean(participant);
}

async function ownsParticipantFile(user: CurrentUser, fileId: string): Promise<boolean> {
  const participant = await db.participant.findFirst({
    where: {
      userId: user.id,
      deletedAt: null,
      OR: [{ photoFileId: fileId }, { registration: { documents: { some: { fileId } } } }],
    },
    select: { id: true },
  });
  return Boolean(participant);
}

/**
 * Central read policy for stored files. Private files are only served to the
 * uploader, the person they belong to, their team manager (photos only) or staff
 * with the matching permission. Identity documents need participants.viewSensitive.
 */
export async function canReadFile(file: FileAccessSubject): Promise<boolean> {
  if (file.visibility === "PUBLIC") return true;
  if (file.purpose === "PARTICIPANT_PHOTO" && (await isPublicParticipantPhoto(file.id))) return true;

  const user = await getCurrentUser();
  if (!user) return false;
  if (file.uploadedById === user.id) return true;

  switch (file.purpose) {
    case "PARTICIPANT_PHOTO":
      return (
        hasPermission(user, "participants.view", "accreditation.view", "verification.scan") ||
        (await ownsParticipantFile(user, file.id)) ||
        (await managesParticipantWithPhoto(user, file.id))
      );
    case "REGISTRATION_DOCUMENT":
      return hasPermission(user, "participants.viewSensitive") || (await ownsParticipantFile(user, file.id));
    case "GENERATED_PDF":
      return hasPermission(user, "accreditation.print");
    default:
      return hasPermission(user, "content.manage", "settings.manage");
  }
}
