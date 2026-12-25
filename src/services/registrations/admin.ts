import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type {
  ApprovalAction,
  DocumentStatus,
  DocumentType,
  DuplicateFlagStatus,
  Gender,
  IdentificationType,
  OfficialRole,
  ParticipantType,
  PlayingPosition,
  RegistrationKind,
  RegistrationStatus,
} from "@/generated/prisma/enums";
import { writeAudit } from "@/lib/audit";
import { hasPermission, type CurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { fileUrl } from "@/lib/files/urls";
import { fullName } from "@/lib/format";
import { ageOn } from "@/lib/registrations/eligibility";
import {
  availableDecisions,
  canReviewDocuments as documentsReviewable,
  isSelfReview,
  PENDING_STATUSES,
  type ReviewDecision,
} from "@/lib/registrations/workflow";
import { getCurrentEdition } from "@/lib/tournament";

export const ADMIN_PAGE_SIZE = 25;

/** "OPEN" groups every status still waiting on someone. */
export type StatusFilter = RegistrationStatus | "OPEN";

export interface RegistrationFilters {
  kind?: RegistrationKind;
  status?: StatusFilter;
  categoryId?: string;
  teamId?: string;
  /** Name, reference or team name. */
  q?: string;
  page?: number;
}

export interface AdminRegistrationRow {
  id: string;
  reference: string;
  kind: RegistrationKind;
  status: RegistrationStatus;
  name: string;
  role: string | null;
  jerseyNumber: number | null;
  teamName: string | null;
  categoryName: string | null;
  submittedAt: Date | null;
  openDuplicates: number;
  pendingDocuments: number;
}

function statusWhere(status: StatusFilter | undefined): Prisma.RegistrationWhereInput {
  if (!status) return {};
  if (status === "OPEN") return { status: { in: [...PENDING_STATUSES] } };
  return { status };
}

/** Registration kinds the viewer may list: teams need teams.view, people need participants.view. */
export function viewableKinds(viewer: CurrentUser): RegistrationKind[] {
  const kinds: RegistrationKind[] = [];
  if (hasPermission(viewer, "teams.view")) kinds.push("TEAM");
  if (hasPermission(viewer, "participants.view")) kinds.push("PLAYER", "COACH", "OFFICIAL");
  return kinds;
}

/**
 * The filter used by the list, its status counts and the exports, limited to the
 * registration kinds the viewer may see.
 */
export function registrationWhere(
  viewer: CurrentUser,
  editionId: string,
  filters: RegistrationFilters,
  includeStatus = true,
): Prisma.RegistrationWhereInput {
  const and: Prisma.RegistrationWhereInput[] = [{ editionId }, { kind: { in: viewableKinds(viewer) } }];
  if (filters.kind) and.push({ kind: filters.kind });
  if (includeStatus) and.push(statusWhere(filters.status));
  if (filters.categoryId) {
    and.push({ OR: [{ team: { categoryId: filters.categoryId } }, { affiliatedTeam: { categoryId: filters.categoryId } }] });
  }
  if (filters.teamId) and.push({ OR: [{ teamId: filters.teamId }, { affiliatedTeamId: filters.teamId }] });
  const q = filters.q?.trim();
  if (q) {
    const contains = { contains: q, mode: "insensitive" as const };
    const words = q.split(/\s+/).filter(Boolean).slice(0, 4);
    and.push({
      OR: [
        { reference: contains },
        { team: { name: contains } },
        { affiliatedTeam: { name: contains } },
        { participant: { AND: words.map((word) => ({ normalizedName: { contains: word.toLowerCase() } })) } },
      ],
    });
  }
  return { AND: and };
}

const ROW_SELECT = {
  id: true,
  reference: true,
  kind: true,
  status: true,
  submittedAt: true,
  team: { select: { name: true, category: { select: { name: true } } } },
  affiliatedTeam: { select: { name: true, category: { select: { name: true } } } },
  documents: { where: { status: "PENDING" }, select: { id: true } },
  participant: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      otherNames: true,
      type: true,
      officialRole: true,
      organisation: true,
      player: { select: { jerseyNumber: true, position: true } },
      coach: { select: { role: true } },
      _count: { select: { duplicateFlags: { where: { status: "OPEN" } }, duplicateMatches: { where: { status: "OPEN" } } } },
    },
  },
} satisfies Prisma.RegistrationSelect;

type RowRecord = Prisma.RegistrationGetPayload<{ select: typeof ROW_SELECT }>;

function toRow(row: RowRecord): AdminRegistrationRow {
  const person = row.participant;
  const team = row.team ?? row.affiliatedTeam;
  return {
    id: row.id,
    reference: row.reference,
    kind: row.kind,
    status: row.status,
    name: row.team?.name ?? (person ? fullName(person) : row.reference),
    role: person ? (person.player?.position ?? person.coach?.role ?? person.officialRole ?? person.type) : null,
    jerseyNumber: person?.player?.jerseyNumber ?? null,
    teamName: row.team ? null : (row.affiliatedTeam?.name ?? person?.organisation ?? null),
    categoryName: team?.category.name ?? null,
    submittedAt: row.submittedAt,
    openDuplicates: person ? person._count.duplicateFlags + person._count.duplicateMatches : 0,
    pendingDocuments: row.documents.length,
  };
}

export interface RegistrationList {
  rows: AdminRegistrationRow[];
  total: number;
  page: number;
  pageCount: number;
  statusCounts: Partial<Record<RegistrationStatus, number>>;
}

export async function listRegistrationsForAdmin(viewer: CurrentUser, filters: RegistrationFilters): Promise<RegistrationList> {
  const edition = await getCurrentEdition();
  if (!edition) return { rows: [], total: 0, page: 1, pageCount: 1, statusCounts: {} };
  const where = registrationWhere(viewer, edition.id, filters);
  const page = Math.max(1, Math.floor(filters.page ?? 1));
  const [total, rows, grouped] = await Promise.all([
    db.registration.count({ where }),
    db.registration.findMany({
      where,
      orderBy: [{ submittedAt: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
      select: ROW_SELECT,
    }),
    db.registration.groupBy({ by: ["status"], where: registrationWhere(viewer, edition.id, filters, false), _count: { _all: true } }),
  ]);
  return {
    rows: rows.map(toRow),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
    statusCounts: Object.fromEntries(grouped.map((group) => [group.status, group._count._all])),
  };
}

export interface FilterOptions {
  categories: { id: string; name: string }[];
  teams: { id: string; name: string; categoryName: string }[];
}

export async function listAdminFilterOptions(): Promise<FilterOptions> {
  const edition = await getCurrentEdition();
  if (!edition) return { categories: [], teams: [] };
  const [categories, teams] = await Promise.all([
    db.competitionCategory.findMany({ where: { editionId: edition.id }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    db.team.findMany({
      where: { editionId: edition.id, deletedAt: null },
      orderBy: { name: "asc" },
      select: { id: true, name: true, category: { select: { name: true } } },
    }),
  ]);
  return { categories, teams: teams.map((team) => ({ id: team.id, name: team.name, categoryName: team.category.name })) };
}

// ── Detail ───────────────────────────────────────────────────────────────────

export interface SensitiveDetails {
  dateOfBirth: Date | null;
  age: number | null;
  phone: string | null;
  email: string | null;
  idType: IdentificationType | null;
  idNumber: string | null;
  emergency: { name: string; relationship: string; phone: string } | null;
}

export interface AdminParticipantDetail {
  id: string;
  type: ParticipantType;
  name: string;
  role: OfficialRole | null;
  gender: Gender | null;
  nationality: string | null;
  region: string | null;
  district: string | null;
  organisation: string | null;
  qualifications: string | null;
  licenceNumber: string | null;
  mediaConsent: boolean;
  photoUrl: string | null;
  linkedAccount: boolean;
  team: { id: string; name: string; categoryName: string; status: RegistrationStatus | null } | null;
  player: { jerseyNumber: number; position: PlayingPosition; heightCm: number | null } | null;
  coachingLevel: string | null;
  details: Record<string, string>;
  consents: { regulations: Date | null; accuracy: Date | null; privacy: Date | null };
  /** Present only for staff allowed to see identification and contact details. */
  sensitive: SensitiveDetails | null;
}

export interface AdminTeamDetail {
  id: string;
  name: string;
  shortName: string | null;
  categoryName: string;
  district: string;
  region: string;
  institution: string | null;
  address: string | null;
  managerName: string;
  managerPhone: string;
  managerEmail: string;
  altContactName: string | null;
  altContactPhone: string | null;
  logoUrl: string | null;
  members: { players: number; staff: number; approved: number };
}

export interface AdminDocument {
  id: string;
  type: DocumentType;
  status: DocumentStatus;
  notes: string | null;
  url: string | null;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: Date;
  reviewedAt: Date | null;
}

export interface AdminDuplicate {
  id: string;
  status: DuplicateFlagStatus;
  score: number;
  reasons: string[];
  notes: string | null;
  other: { name: string; type: ParticipantType; teamName: string | null; registrationId: string | null; reference: string | null; status: RegistrationStatus | null };
}

export interface AdminHistoryStep {
  id: string;
  action: ApprovalAction;
  fromStatus: RegistrationStatus | null;
  toStatus: RegistrationStatus;
  notes: string | null;
  actorName: string | null;
  at: Date;
}

export interface AdminRegistrationDetail {
  id: string;
  reference: string;
  kind: RegistrationKind;
  status: RegistrationStatus;
  submittedAt: Date | null;
  reviewedAt: Date | null;
  teamConfirmedAt: Date | null;
  correctionNotes: string | null;
  rejectionReason: string | null;
  reviewNotes: string | null;
  submittedBy: { name: string; email: string } | null;
  decisions: ReviewDecision[];
  /** The viewer is personally involved and may not take decisions. */
  isSelfReview: boolean;
  canReviewDocuments: boolean;
  canReviewDuplicates: boolean;
  team: AdminTeamDetail | null;
  participant: AdminParticipantDetail | null;
  documents: AdminDocument[];
  duplicates: AdminDuplicate[];
  history: AdminHistoryStep[];
}

const PERSON_SELECT = {
  id: true,
  type: true,
  officialRole: true,
  firstName: true,
  lastName: true,
  otherNames: true,
  gender: true,
  nationality: true,
  region: true,
  district: true,
  organisation: true,
  qualifications: true,
  licenceNumber: true,
  mediaConsent: true,
  photoFileId: true,
  userId: true,
  dateOfBirth: true,
  phone: true,
  email: true,
  idType: true,
  idNumber: true,
  regulationsAcceptedAt: true,
  accuracyConfirmedAt: true,
  privacyConsentAt: true,
  team: { select: { id: true, name: true, category: { select: { name: true } }, registration: { select: { status: true } } } },
  player: { select: { jerseyNumber: true, position: true, heightCm: true } },
  coach: { select: { role: true, coachingLevel: true } },
  official: { select: { role: true, details: true } },
  emergencyContact: { select: { name: true, relationship: true, phone: true } },
} satisfies Prisma.ParticipantSelect;

type PersonRecord = Prisma.ParticipantGetPayload<{ select: typeof PERSON_SELECT }>;

function stringDetails(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
}

function toParticipantDetail(person: PersonRecord, showSensitive: boolean, referenceDate: Date): AdminParticipantDetail {
  return {
    id: person.id,
    type: person.type,
    name: fullName(person),
    role: person.coach?.role ?? person.official?.role ?? person.officialRole,
    gender: person.gender,
    nationality: person.nationality,
    region: person.region,
    district: person.district,
    organisation: person.organisation,
    qualifications: person.qualifications,
    licenceNumber: person.licenceNumber,
    mediaConsent: person.mediaConsent,
    photoUrl: fileUrl(person.photoFileId),
    linkedAccount: Boolean(person.userId),
    team: person.team
      ? { id: person.team.id, name: person.team.name, categoryName: person.team.category.name, status: person.team.registration?.status ?? null }
      : null,
    player: person.player,
    coachingLevel: person.coach?.coachingLevel ?? null,
    details: stringDetails(person.official?.details),
    consents: { regulations: person.regulationsAcceptedAt, accuracy: person.accuracyConfirmedAt, privacy: person.privacyConsentAt },
    sensitive: showSensitive
      ? {
          dateOfBirth: person.dateOfBirth,
          age: person.dateOfBirth ? ageOn(person.dateOfBirth, referenceDate) : null,
          phone: person.phone,
          email: person.email,
          idType: person.idType,
          idNumber: person.idNumber,
          emergency: person.emergencyContact,
        }
      : null,
  };
}

async function loadDuplicates(participantId: string): Promise<AdminDuplicate[]> {
  const otherSelect = {
    firstName: true,
    lastName: true,
    otherNames: true,
    type: true,
    team: { select: { name: true } },
    registration: { select: { id: true, reference: true, status: true } },
  } satisfies Prisma.ParticipantSelect;
  const flags = await db.duplicateFlag.findMany({
    where: { OR: [{ participantId }, { matchedParticipantId: participantId }] },
    orderBy: [{ status: "asc" }, { score: "desc" }],
    select: {
      id: true,
      status: true,
      score: true,
      reasons: true,
      notes: true,
      participantId: true,
      participant: { select: otherSelect },
      matchedParticipant: { select: otherSelect },
    },
  });
  return flags.map((flag) => {
    const other = flag.participantId === participantId ? flag.matchedParticipant : flag.participant;
    return {
      id: flag.id,
      status: flag.status,
      score: flag.score,
      reasons: flag.reasons,
      notes: flag.notes,
      other: {
        name: fullName(other),
        type: other.type,
        teamName: other.team?.name ?? null,
        registrationId: other.registration?.id ?? null,
        reference: other.registration?.reference ?? null,
        status: other.registration?.status ?? null,
      },
    };
  });
}

/**
 * Full registration for the review screen. Identification, contact and emergency
 * details are included only for participants.viewSensitive, and each such view is
 * recorded in the audit log.
 */
export async function getRegistrationForAdmin(viewer: CurrentUser, registrationId: string): Promise<AdminRegistrationDetail | null> {
  const edition = await getCurrentEdition();
  if (!edition) return null;
  const registration = await db.registration.findFirst({
    where: { id: registrationId, editionId: edition.id },
    select: {
      id: true,
      reference: true,
      kind: true,
      status: true,
      submittedAt: true,
      reviewedAt: true,
      teamConfirmedAt: true,
      correctionNotes: true,
      rejectionReason: true,
      reviewNotes: true,
      submittedById: true,
      submittedBy: { select: { name: true, email: true } },
      affiliatedTeam: { select: { managers: { select: { userId: true } } } },
      team: {
        select: {
          id: true,
          name: true,
          shortName: true,
          district: true,
          region: true,
          institution: true,
          address: true,
          managerName: true,
          managerPhone: true,
          managerEmail: true,
          altContactName: true,
          altContactPhone: true,
          logoFileId: true,
          category: { select: { name: true } },
          managers: { select: { userId: true } },
          participants: { where: { deletedAt: null }, select: { type: true, registration: { select: { status: true } } } },
        },
      },
      participant: { select: PERSON_SELECT },
      documents: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          type: true,
          status: true,
          notes: true,
          createdAt: true,
          reviewedAt: true,
          file: { select: { id: true, originalName: true, mimeType: true, sizeBytes: true, deletedAt: true } },
        },
      },
      approvals: {
        orderBy: { createdAt: "asc" },
        select: { id: true, action: true, fromStatus: true, toStatus: true, notes: true, createdAt: true, actor: { select: { name: true } } },
      },
    },
  });
  if (!registration) return null;
  if (registration.kind === "TEAM" ? !hasPermission(viewer, "teams.view") : !hasPermission(viewer, "participants.view")) return null;

  const managerIds = (registration.team ?? registration.affiliatedTeam)?.managers.map((manager) => manager.userId) ?? [];
  const selfReview = isSelfReview(viewer.id, {
    submittedById: registration.submittedById,
    participantUserId: registration.participant?.userId ?? null,
    teamManagerIds: managerIds,
  });
  const showSensitive = hasPermission(viewer, "participants.viewSensitive");
  const team = registration.team;
  const person = registration.participant;

  if (person && showSensitive) {
    await writeAudit({
      actorId: viewer.id,
      action: "participant.sensitive_viewed",
      entityType: "Participant",
      entityId: person.id,
      summary: `Identification and contact details viewed on registration ${registration.reference}`,
    });
  }

  return {
    id: registration.id,
    reference: registration.reference,
    kind: registration.kind,
    status: registration.status,
    submittedAt: registration.submittedAt,
    reviewedAt: registration.reviewedAt,
    teamConfirmedAt: registration.teamConfirmedAt,
    correctionNotes: registration.correctionNotes,
    rejectionReason: registration.rejectionReason,
    reviewNotes: registration.reviewNotes,
    submittedBy: registration.submittedBy,
    decisions: selfReview ? [] : availableDecisions(registration.status),
    isSelfReview: selfReview,
    canReviewDocuments:
      !selfReview &&
      showSensitive &&
      documentsReviewable(registration.status) &&
      hasPermission(viewer, registration.kind === "TEAM" ? "teams.review" : "participants.review"),
    canReviewDuplicates: !selfReview && hasPermission(viewer, "duplicates.review"),
    team: team
      ? {
          id: team.id,
          name: team.name,
          shortName: team.shortName,
          categoryName: team.category.name,
          district: team.district,
          region: team.region,
          institution: team.institution,
          address: team.address,
          managerName: team.managerName,
          managerPhone: team.managerPhone,
          managerEmail: team.managerEmail,
          altContactName: team.altContactName,
          altContactPhone: team.altContactPhone,
          logoUrl: fileUrl(team.logoFileId),
          members: {
            players: team.participants.filter((member) => member.type === "PLAYER").length,
            staff: team.participants.filter((member) => member.type !== "PLAYER").length,
            approved: team.participants.filter((member) => member.registration?.status === "APPROVED").length,
          },
        }
      : null,
    participant: person ? toParticipantDetail(person, showSensitive, edition.startDate ?? new Date()) : null,
    documents: registration.documents.map((document) => ({
      id: document.id,
      type: document.type,
      status: document.status,
      notes: document.notes,
      // The file route serves registration documents to staff only with participants.viewSensitive (see canReadFile).
      url: document.file.deletedAt || !showSensitive ? null : fileUrl(document.file.id),
      originalName: document.file.originalName,
      mimeType: document.file.mimeType,
      sizeBytes: document.file.sizeBytes,
      uploadedAt: document.createdAt,
      reviewedAt: document.reviewedAt,
    })),
    duplicates: person ? await loadDuplicates(person.id) : [],
    history: registration.approvals.map((step) => ({
      id: step.id,
      action: step.action,
      fromStatus: step.fromStatus,
      toStatus: step.toStatus,
      notes: step.notes,
      actorName: step.actor?.name ?? null,
      at: step.createdAt,
    })),
  };
}
