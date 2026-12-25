import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type {
  AccreditationStatus,
  ApprovalAction,
  DocumentStatus,
  DocumentType,
  RegistrationKind,
  RegistrationStatus,
} from "@/generated/prisma/enums";
import type { CurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { fullName } from "@/lib/format";
import { canResubmit, canWithdraw } from "@/lib/registrations/workflow";
import { getCurrentEdition } from "@/lib/tournament";

/**
 * Read models for the participant portal. Every query is scoped to records the
 * signed-in user owns: registrations they submitted, their own participant
 * record, or teams they manage. Sensitive fields (ID numbers, dates of birth,
 * emergency contacts) are never selected here.
 */

function ownRegistrationsWhere(user: CurrentUser, editionId: string): Prisma.RegistrationWhereInput {
  const owned: Prisma.RegistrationWhereInput[] = [
    { submittedById: user.id },
    { participant: { userId: user.id, deletedAt: null } },
  ];
  if (user.managedTeamIds.length > 0) owned.push({ teamId: { in: user.managedTeamIds } });
  return { editionId, OR: owned };
}

const SUBJECT_SELECT = {
  team: { select: { name: true, category: { select: { name: true } } } },
  participant: { select: { firstName: true, lastName: true, otherNames: true } },
  affiliatedTeam: { select: { name: true, category: { select: { name: true } } } },
} satisfies Prisma.RegistrationSelect;

type SubjectRow = Prisma.RegistrationGetPayload<{ select: typeof SUBJECT_SELECT }>;

function describeSubject(row: SubjectRow): { subject: string; teamName: string | null; categoryName: string | null } {
  const team = row.team ?? row.affiliatedTeam;
  return {
    subject: row.team?.name ?? (row.participant ? fullName(row.participant) : "Registration"),
    teamName: row.team ? null : (row.affiliatedTeam?.name ?? null),
    categoryName: team?.category.name ?? null,
  };
}

export interface RegistrationStep {
  action: ApprovalAction;
  toStatus: RegistrationStatus;
  at: Date;
}

export interface MyRegistration {
  id: string;
  reference: string;
  kind: RegistrationKind;
  status: RegistrationStatus;
  subject: string;
  teamName: string | null;
  categoryName: string | null;
  submittedAt: Date | null;
  updatedAt: Date;
  /** Applicant-facing notes, only while they are relevant to the current status. */
  correctionNotes: string | null;
  rejectionReason: string | null;
  documentCount: number;
  history: RegistrationStep[];
  /** The user may correct and resubmit it (same rule as loadEditableRegistration). */
  canEdit: boolean;
  /** The user may withdraw it (same rule as withdrawRegistration). */
  canWithdraw: boolean;
}

interface OwnershipRow {
  kind: RegistrationKind;
  status: RegistrationStatus;
  submittedById: string | null;
  teamId: string | null;
  affiliatedTeamId: string | null;
  participant: { userId: string | null } | null;
}

function registrationPermissions(user: CurrentUser, row: OwnershipRow): { canEdit: boolean; canWithdraw: boolean } {
  const submitted = row.submittedById === user.id;
  const ownRecord = row.participant?.userId === user.id;
  const teamId = row.teamId ?? row.affiliatedTeamId;
  const manages = teamId !== null && user.managedTeamIds.includes(teamId);
  // Corrections to a participant show their ID and emergency details, so other managers cannot edit them.
  const mayEdit = row.kind === "TEAM" ? submitted || manages : submitted || ownRecord;
  return {
    canEdit: mayEdit && canResubmit(row.status),
    canWithdraw: (submitted || ownRecord || manages) && canWithdraw(row.status),
  };
}

export async function listMyRegistrations(user: CurrentUser): Promise<MyRegistration[]> {
  const edition = await getCurrentEdition();
  if (!edition) return [];
  const rows = await db.registration.findMany({
    where: ownRegistrationsWhere(user, edition.id),
    orderBy: [{ updatedAt: "desc" }],
    select: {
      id: true,
      reference: true,
      kind: true,
      status: true,
      submittedAt: true,
      updatedAt: true,
      correctionNotes: true,
      rejectionReason: true,
      submittedById: true,
      teamId: true,
      affiliatedTeamId: true,
      ...SUBJECT_SELECT,
      participant: { select: { ...SUBJECT_SELECT.participant.select, userId: true } },
      _count: { select: { documents: true } },
      // Staff notes on approval steps are internal and deliberately not selected.
      approvals: { orderBy: { createdAt: "asc" }, select: { action: true, toStatus: true, createdAt: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    reference: row.reference,
    kind: row.kind,
    status: row.status,
    ...describeSubject(row),
    submittedAt: row.submittedAt,
    updatedAt: row.updatedAt,
    correctionNotes: row.status === "REQUIRES_CORRECTION" ? row.correctionNotes : null,
    rejectionReason: row.status === "REJECTED" ? row.rejectionReason : null,
    documentCount: row._count.documents,
    history: row.approvals.map((step) => ({ action: step.action, toStatus: step.toStatus, at: step.createdAt })),
    ...registrationPermissions(user, row),
  }));
}

export interface MyDocument {
  id: string;
  type: DocumentType;
  status: DocumentStatus;
  fileId: string;
  fileName: string;
  sizeBytes: number;
  uploadedAt: Date;
  /** Reviewer note, shown only when the document was not accepted. */
  reviewNote: string | null;
  registrationReference: string;
  subject: string;
}

export async function listMyDocuments(user: CurrentUser): Promise<MyDocument[]> {
  const edition = await getCurrentEdition();
  if (!edition) return [];
  const rows = await db.registrationDocument.findMany({
    where: {
      registration: ownRegistrationsWhere(user, edition.id),
      file: { deletedAt: null },
      // Same rule as canReadFile (lib/files/access): documents the user uploaded or that
      // belong to their own participant record. Managers do not see players' uploads.
      OR: [
        { file: { uploadedById: user.id } },
        { registration: { participant: { userId: user.id, deletedAt: null } } },
      ],
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      type: true,
      status: true,
      notes: true,
      createdAt: true,
      file: { select: { id: true, originalName: true, sizeBytes: true } },
      registration: { select: { reference: true, ...SUBJECT_SELECT } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    status: row.status,
    fileId: row.file.id,
    fileName: row.file.originalName,
    sizeBytes: row.file.sizeBytes,
    uploadedAt: row.createdAt,
    reviewNote: row.status === "REJECTED" ? row.notes : null,
    registrationReference: row.registration.reference,
    subject: describeSubject(row.registration).subject,
  }));
}

export interface MyAccreditation {
  id: string;
  number: string;
  status: AccreditationStatus;
  issueNumber: number;
  holderName: string;
  teamName: string | null;
  category: { name: string; badgeLabel: string; color: string; textColor: string };
  zones: string[];
  validFrom: Date | null;
  validUntil: Date | null;
  issuedAt: Date;
}

/** The signed-in user's own current accreditation(s); replaced badges are excluded. */
export async function listMyAccreditations(user: CurrentUser): Promise<MyAccreditation[]> {
  const edition = await getCurrentEdition();
  if (!edition) return [];
  const rows = await db.accreditation.findMany({
    where: {
      editionId: edition.id,
      currentForParticipantId: { not: null },
      participant: { userId: user.id, deletedAt: null },
    },
    orderBy: { issuedAt: "desc" },
    select: {
      id: true,
      number: true,
      status: true,
      issueNumber: true,
      zones: true,
      validFrom: true,
      validUntil: true,
      issuedAt: true,
      category: { select: { name: true, badgeLabel: true, color: true, textColor: true } },
      participant: { select: { firstName: true, lastName: true, otherNames: true, team: { select: { name: true } } } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    number: row.number,
    status: row.status,
    issueNumber: row.issueNumber,
    holderName: fullName(row.participant),
    teamName: row.participant.team?.name ?? null,
    category: row.category,
    zones: row.zones,
    validFrom: row.validFrom,
    validUntil: row.validUntil,
    issuedAt: row.issuedAt,
  }));
}
