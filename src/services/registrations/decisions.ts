import "server-only";
import type { NotificationType, RegistrationKind, RegistrationStatus } from "@/generated/prisma/enums";
import { AppError, fieldError } from "@/lib/actions";
import { writeAudit } from "@/lib/audit";
import { hasPermission, type CurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { fullName } from "@/lib/format";
import type { PermissionKey } from "@/lib/permissions/catalog";
import {
  canReviewDocuments,
  canTeamDecide,
  canWithdraw,
  decisionNeedsNotes,
  DOCUMENT_BLOCKER_MESSAGE,
  documentApprovalBlocker,
  isSelfReview,
  reviewTransition,
  type ReviewDecision,
} from "@/lib/registrations/workflow";
import { REGISTRATION_KIND_LABEL } from "@/lib/status-labels";
import { scheduleNotices, type DbClient } from "@/services/registrations/shared";

const DECISION_SELECT = {
  id: true,
  reference: true,
  kind: true,
  status: true,
  submittedById: true,
  teamId: true,
  affiliatedTeamId: true,
  team: { select: { id: true, name: true, managers: { select: { userId: true } } } },
  affiliatedTeam: { select: { id: true, name: true, managers: { select: { userId: true } }, registration: { select: { status: true } } } },
  participant: { select: { id: true, userId: true, firstName: true, lastName: true, otherNames: true } },
} as const;

async function loadForDecision(registrationId: string) {
  const registration = await db.registration.findUnique({ where: { id: registrationId }, select: DECISION_SELECT });
  if (!registration) throw new AppError("This registration could not be found.", "NOT_FOUND");
  return registration;
}

type DecisionRow = Awaited<ReturnType<typeof loadForDecision>>;

function subjectName(registration: DecisionRow): string {
  if (registration.team) return registration.team.name;
  return registration.participant ? fullName(registration.participant) : registration.reference;
}

function managerIds(registration: DecisionRow): string[] {
  return (registration.team ?? registration.affiliatedTeam)?.managers.map((manager) => manager.userId) ?? [];
}

/** The people told about a decision: whoever submitted it and the participant's own account. */
function applicantIds(registration: DecisionRow): (string | null)[] {
  return [registration.submittedById, registration.participant?.userId ?? null];
}

function conflict(): AppError {
  return new AppError("This application has changed since the page was loaded. Reload and try again.", "CONFLICT");
}

// ── Applicant actions ────────────────────────────────────────────────────────

/** The applicant (or the team's manager) withdraws an application that is still open. */
export async function withdrawRegistration(user: CurrentUser, registrationId: string): Promise<void> {
  const registration = await loadForDecision(registrationId);
  const owns =
    registration.submittedById === user.id ||
    registration.participant?.userId === user.id ||
    managerIds(registration).includes(user.id);
  if (!owns) throw new AppError("You can only withdraw applications you submitted, manage or that are your own.", "FORBIDDEN");
  if (!canWithdraw(registration.status)) throw new AppError("This application can no longer be withdrawn.", "CONFLICT");

  await db.$transaction(async (tx) => {
    const moved = await tx.registration.updateMany({
      where: { id: registration.id, status: registration.status },
      data: { status: "WITHDRAWN" },
    });
    if (moved.count === 0) throw conflict();
    await tx.registrationApproval.create({
      data: { registrationId: registration.id, action: "WITHDRAWN", fromStatus: registration.status, toStatus: "WITHDRAWN", actorId: user.id },
    });
    await writeAudit(
      {
        actorId: user.id,
        action: "registration.withdrawn",
        entityType: "Registration",
        entityId: registration.id,
        summary: `Registration ${registration.reference} withdrawn`,
        before: { status: registration.status },
        after: { status: "WITHDRAWN" },
      },
      tx,
    );
  });
}

/** A team manager confirms or declines that an applicant belongs to their team. */
export async function decideTeamMembership(
  user: CurrentUser,
  registrationId: string,
  decision: "CONFIRM" | "DECLINE",
  reason: string | null,
): Promise<void> {
  const registration = await loadForDecision(registrationId);
  const teamId = registration.affiliatedTeamId;
  if (!teamId || !user.managedTeamIds.includes(teamId)) {
    throw new AppError("Only the team's manager can confirm or decline this application.", "FORBIDDEN");
  }
  if (!canTeamDecide(registration.status)) throw new AppError("This application is no longer waiting for the team.", "CONFLICT");
  const confirm = decision === "CONFIRM";
  if (confirm && registration.affiliatedTeam?.registration?.status !== "APPROVED") {
    throw new AppError("Your team is not approved at the moment, so it cannot confirm new members. Contact the organisers.", "CONFLICT");
  }

  const toStatus: RegistrationStatus = confirm ? "PENDING_ADMIN_REVIEW" : "REJECTED";
  const declineReason = reason ?? "The team manager did not confirm this person is part of the team.";
  const name = subjectName(registration);
  const teamName = registration.affiliatedTeam?.name ?? "the team";

  await db.$transaction(async (tx) => {
    const now = new Date();
    const moved = await tx.registration.updateMany({
      where: { id: registration.id, status: "PENDING_TEAM_CONFIRMATION" },
      data: confirm ? { status: toStatus, teamConfirmedAt: now } : { status: toStatus, rejectionReason: declineReason, reviewedAt: now },
    });
    if (moved.count === 0) throw conflict();
    await tx.registrationApproval.create({
      data: {
        registrationId: registration.id,
        action: confirm ? "TEAM_CONFIRMED" : "TEAM_DECLINED",
        fromStatus: "PENDING_TEAM_CONFIRMATION",
        toStatus,
        notes: confirm ? null : declineReason,
        actorId: user.id,
      },
    });
    await writeAudit(
      {
        actorId: user.id,
        action: confirm ? "registration.team_confirmed" : "registration.team_declined",
        entityType: "Registration",
        entityId: registration.id,
        summary: `${name} ${confirm ? "confirmed" : "declined"} by the manager of ${teamName} (${registration.reference})`,
        before: { status: "PENDING_TEAM_CONFIRMATION" },
        after: { status: toStatus },
      },
      tx,
    );
  });

  scheduleNotices([
    {
      userIds: applicantIds(registration).filter((id) => id !== user.id),
      type: confirm ? "REGISTRATION_SUBMITTED" : "REGISTRATION_REJECTED",
      title: confirm ? `${teamName} confirmed your application` : `${teamName} did not confirm your application`,
      body: confirm
        ? `${name} (${registration.reference}) is now with the registration committee for review.`
        : `${name} (${registration.reference}) was not confirmed by the team. Reason: ${declineReason}`,
      link: "/portal/registrations",
    },
  ]);
}

// ── Staff decisions ──────────────────────────────────────────────────────────

function reviewPermission(kind: RegistrationKind, decision: ReviewDecision): PermissionKey {
  const suspending = decision === "SUSPEND" || decision === "REINSTATE";
  if (kind === "TEAM") return suspending ? "teams.suspend" : "teams.review";
  return suspending ? "participants.suspend" : "participants.review";
}

const DECISION_NOTICE: Record<ReviewDecision, { type: NotificationType; verb: string }> = {
  APPROVE: { type: "REGISTRATION_APPROVED", verb: "approved" },
  REQUEST_CORRECTION: { type: "CORRECTION_REQUESTED", verb: "needs corrections" },
  REJECT: { type: "REGISTRATION_REJECTED", verb: "was not approved" },
  SUSPEND: { type: "SYSTEM", verb: "has been suspended" },
  REINSTATE: { type: "REGISTRATION_APPROVED", verb: "has been reinstated" },
};

/** What the approved team, player or official may do next, for the approval notice. */
function approvalFollowUp(kind: RegistrationKind): string {
  if (kind === "TEAM") return "You can now add players, coaches and team officials from the roster page.";
  if (kind === "PLAYER") return "Accreditation will be issued by the organisers.";
  return "Your accreditation will be issued by the organisers.";
}

/**
 * Conditions for approval, read inside the decision transaction so a team suspension,
 * new duplicate flag or document decision committed meanwhile is taken into account.
 */
async function assertApprovable(tx: DbClient, registration: DecisionRow): Promise<void> {
  if (registration.kind !== "TEAM" && registration.affiliatedTeamId) {
    const team = await tx.team.findUnique({
      where: { id: registration.affiliatedTeamId },
      select: { registration: { select: { status: true } } },
    });
    if (team?.registration?.status !== "APPROVED") {
      throw new AppError("Approve the team before approving its players and officials.", "CONFLICT");
    }
  }
  const documents = await tx.registrationDocument.findMany({
    where: { registrationId: registration.id },
    select: { type: true, status: true, createdAt: true },
  });
  const blocker = documentApprovalBlocker(documents.map((document) => ({ ...document, uploadedAt: document.createdAt })));
  if (blocker) throw new AppError(DOCUMENT_BLOCKER_MESSAGE[blocker], "CONFLICT");
  if (registration.participant) {
    const openFlags = await tx.duplicateFlag.count({
      where: {
        status: "OPEN",
        OR: [{ participantId: registration.participant.id }, { matchedParticipantId: registration.participant.id }],
      },
    });
    if (openFlags > 0) throw new AppError("Review the possible duplicate records before approving this application.", "CONFLICT");
  }
}

/** Grants the scoped TEAM_MANAGER role to everyone managing a newly approved team. */
async function grantTeamManagerRoles(tx: DbClient, registration: DecisionRow, actorId: string) {
  const team = registration.team;
  if (!team || team.managers.length === 0) return;
  const role = await tx.role.findUnique({ where: { key: "TEAM_MANAGER" }, select: { id: true } });
  if (!role) return;
  await tx.userRole.createMany({
    data: team.managers.map((manager) => ({ userId: manager.userId, roleId: role.id, teamId: team.id, grantedById: actorId })),
    skipDuplicates: true,
  });
}

export interface ReviewResult {
  teamIds: string[];
}

/** A registration officer's decision. Returns the teams whose public pages may change. */
export async function reviewRegistration(
  actor: CurrentUser,
  registrationId: string,
  decision: ReviewDecision,
  notes: string | null,
): Promise<ReviewResult> {
  const registration = await loadForDecision(registrationId);
  if (!hasPermission(actor, reviewPermission(registration.kind, decision))) {
    throw new AppError("You do not have permission to take this decision.", "FORBIDDEN");
  }
  const selfReview = isSelfReview(actor.id, {
    submittedById: registration.submittedById,
    participantUserId: registration.participant?.userId ?? null,
    teamManagerIds: managerIds(registration),
  });
  if (selfReview) {
    throw new AppError("You cannot decide on an application you submitted, manage or are part of. Ask another officer.", "FORBIDDEN");
  }
  const transition = reviewTransition(registration.status, decision);
  if (!transition) throw conflict();
  if (decisionNeedsNotes(decision) && !notes) throw fieldError("notes", "Explain the decision. The applicant will see this note.");

  const now = new Date();
  await db.$transaction(async (tx) => {
    if (decision === "APPROVE") await assertApprovable(tx, registration);
    const moved = await tx.registration.updateMany({
      where: { id: registration.id, status: registration.status },
      data: {
        status: transition.to,
        reviewedAt: now,
        ...(decision === "REQUEST_CORRECTION" ? { correctionNotes: notes } : {}),
        ...(decision === "REJECT" ? { rejectionReason: notes } : {}),
        ...(decision === "SUSPEND" || decision === "APPROVE" || decision === "REINSTATE" ? { reviewNotes: notes } : {}),
      },
    });
    if (moved.count === 0) throw conflict();
    await tx.registrationApproval.create({
      data: {
        registrationId: registration.id,
        action: transition.action,
        fromStatus: registration.status,
        toStatus: transition.to,
        notes,
        actorId: actor.id,
      },
    });
    if (registration.kind === "TEAM" && decision === "APPROVE") await grantTeamManagerRoles(tx, registration, actor.id);
    await writeAudit(
      {
        actorId: actor.id,
        action: `registration.${decision.toLowerCase()}`,
        entityType: "Registration",
        entityId: registration.id,
        summary: `${REGISTRATION_KIND_LABEL[registration.kind]} registration ${registration.reference} (${subjectName(registration)}): ${DECISION_NOTICE[decision].verb}`,
        before: { status: registration.status },
        after: { status: transition.to },
      },
      tx,
    );
  });

  const notice = DECISION_NOTICE[decision];
  const label = REGISTRATION_KIND_LABEL[registration.kind].toLowerCase();
  const name = subjectName(registration);
  const detail =
    decision === "APPROVE" || decision === "REINSTATE"
      ? approvalFollowUp(registration.kind)
      : decision === "REQUEST_CORRECTION"
        ? `What to change: ${notes} Sign in to correct and resubmit it.`
        : `Reason: ${notes}`;
  scheduleNotices([
    {
      userIds: applicantIds(registration),
      type: notice.type,
      title: `${name}: ${label} registration ${notice.verb}`,
      body: `Registration ${registration.reference} ${notice.verb}. ${detail}`,
      link: "/portal/registrations",
    },
  ]);

  return { teamIds: [registration.teamId, registration.affiliatedTeamId].filter((id): id is string => Boolean(id)) };
}

/** Accepts or rejects one uploaded document. */
export async function reviewDocument(
  actor: CurrentUser,
  documentId: string,
  status: "ACCEPTED" | "REJECTED",
  notes: string | null,
): Promise<void> {
  const document = await db.registrationDocument.findUnique({
    where: { id: documentId },
    select: { id: true, type: true, status: true, registration: { select: DECISION_SELECT } },
  });
  if (!document) throw new AppError("This document could not be found.", "NOT_FOUND");
  const registration = document.registration;
  const reviewKey: PermissionKey = registration.kind === "TEAM" ? "teams.review" : "participants.review";
  if (!hasPermission(actor, reviewKey) || !hasPermission(actor, "participants.viewSensitive")) {
    throw new AppError("You do not have permission to review documents.", "FORBIDDEN");
  }
  if (
    isSelfReview(actor.id, {
      submittedById: registration.submittedById,
      participantUserId: registration.participant?.userId ?? null,
      teamManagerIds: managerIds(registration),
    })
  ) {
    throw new AppError("You cannot review documents for an application you are involved in.", "FORBIDDEN");
  }
  if (!canReviewDocuments(registration.status)) {
    throw new AppError("Documents can only be reviewed while the application is under review.", "CONFLICT");
  }
  if (status === "REJECTED" && !notes) throw fieldError("notes", "Say what is wrong with the document so it can be replaced.");

  await db.$transaction(async (tx) => {
    const moved = await tx.registrationDocument.updateMany({
      where: { id: document.id, status: document.status },
      data: { status, notes, reviewedById: actor.id, reviewedAt: new Date() },
    });
    if (moved.count === 0) throw conflict();
    await writeAudit(
      {
        actorId: actor.id,
        action: status === "ACCEPTED" ? "document.accepted" : "document.rejected",
        entityType: "RegistrationDocument",
        entityId: document.id,
        summary: `${document.type} for ${registration.reference} ${status === "ACCEPTED" ? "accepted" : "rejected"}`,
        before: { status: document.status },
        after: { status },
      },
      tx,
    );
  });
}

const DUPLICATE_PARTY_SELECT = {
  userId: true,
  team: { select: { managers: { select: { userId: true } } } },
  registration: { select: { submittedById: true, affiliatedTeam: { select: { managers: { select: { userId: true } } } } } },
} as const;

interface DuplicateParty {
  userId: string | null;
  team: { managers: { userId: string }[] } | null;
  registration: { submittedById: string | null; affiliatedTeam: { managers: { userId: string }[] } | null } | null;
}

function involvedInDuplicate(actorId: string, party: DuplicateParty): boolean {
  const managers = [...(party.team?.managers ?? []), ...(party.registration?.affiliatedTeam?.managers ?? [])];
  return isSelfReview(actorId, {
    submittedById: party.registration?.submittedById ?? null,
    participantUserId: party.userId,
    teamManagerIds: managers.map((manager) => manager.userId),
  });
}

/** Resolves a possible-duplicate flag as a different person (dismissed) or the same person (confirmed). */
export async function reviewDuplicateFlag(
  actor: CurrentUser,
  flagId: string,
  status: "DISMISSED" | "CONFIRMED",
  notes: string | null,
): Promise<void> {
  if (!hasPermission(actor, "duplicates.review")) throw new AppError("You do not have permission to review duplicates.", "FORBIDDEN");
  const flag = await db.duplicateFlag.findUnique({
    where: { id: flagId },
    select: { id: true, status: true, participantId: true, participant: { select: DUPLICATE_PARTY_SELECT }, matchedParticipant: { select: DUPLICATE_PARTY_SELECT } },
  });
  if (!flag) throw new AppError("This duplicate flag could not be found.", "NOT_FOUND");
  if (involvedInDuplicate(actor.id, flag.participant) || involvedInDuplicate(actor.id, flag.matchedParticipant)) {
    throw new AppError("You cannot resolve a possible duplicate involving an application you submitted, manage or are part of.", "FORBIDDEN");
  }
  if (status === "CONFIRMED" && !notes) throw fieldError("notes", "Record what was found, for example which record is kept.");

  await db.$transaction(async (tx) => {
    const moved = await tx.duplicateFlag.updateMany({
      where: { id: flag.id, status: "OPEN" },
      data: { status, notes, reviewedById: actor.id, reviewedAt: new Date() },
    });
    if (moved.count === 0) throw conflict();
    await writeAudit(
      {
        actorId: actor.id,
        action: status === "DISMISSED" ? "duplicate.dismissed" : "duplicate.confirmed",
        entityType: "DuplicateFlag",
        entityId: flag.id,
        summary: `Possible duplicate ${status === "DISMISSED" ? "dismissed as different people" : "confirmed as the same person"}`,
        before: { status: flag.status },
        after: { status, participantId: flag.participantId },
      },
      tx,
    );
  });
}
