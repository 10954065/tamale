import type { ApprovalAction, DocumentStatus, RegistrationKind, RegistrationStatus } from "@/generated/prisma/enums";

/**
 * Registration workflow rules, kept free of I/O so every transition is unit tested.
 *
 *   submit ──► PENDING_TEAM_CONFIRMATION ──(team confirms)──► PENDING_ADMIN_REVIEW
 *      └──────────────────────────────────────────────────────►┘
 *   PENDING_ADMIN_REVIEW ──► APPROVED | REQUIRES_CORRECTION | REJECTED
 *   REQUIRES_CORRECTION ──(applicant resubmits)──► pending again
 *   APPROVED ──► SUSPENDED ──► APPROVED (reinstated)
 *   any open status ──(applicant withdraws)──► WITHDRAWN
 */

export type ReviewDecision = "APPROVE" | "REQUEST_CORRECTION" | "REJECT" | "SUSPEND" | "REINSTATE";

export const REVIEW_DECISIONS: readonly ReviewDecision[] = ["APPROVE", "REQUEST_CORRECTION", "REJECT", "SUSPEND", "REINSTATE"];

/** Statuses still waiting on someone other than the applicant. */
export const PENDING_STATUSES: readonly RegistrationStatus[] = ["SUBMITTED", "PENDING_TEAM_CONFIRMATION", "PENDING_ADMIN_REVIEW"];

/**
 * Statuses that hold a place on a roster (count towards limits and keep a jersey
 * number taken). Rejected and withdrawn applications release their place.
 */
export const ACTIVE_STATUSES: readonly RegistrationStatus[] = [
  "SUBMITTED",
  "PENDING_TEAM_CONFIRMATION",
  "PENDING_ADMIN_REVIEW",
  "REQUIRES_CORRECTION",
  "APPROVED",
  "SUSPENDED",
];

export function isActiveStatus(status: RegistrationStatus): boolean {
  return ACTIVE_STATUSES.includes(status);
}

export function isPendingStatus(status: RegistrationStatus): boolean {
  return PENDING_STATUSES.includes(status);
}

export interface InitialStatusInput {
  kind: RegistrationKind;
  /** The participant is affiliated with a team (players, coaches, team officials). */
  hasTeam: boolean;
  requireTeamConfirmation: boolean;
  /** The person submitting manages the team (or is staff entering it for them). */
  submitterManagesTeam: boolean;
}

/** Status a new (or corrected and resubmitted) application enters. */
export function submissionStatus(input: InitialStatusInput): RegistrationStatus {
  if (input.kind === "TEAM" || !input.hasTeam) return "PENDING_ADMIN_REVIEW";
  if (input.requireTeamConfirmation && !input.submitterManagesTeam) return "PENDING_TEAM_CONFIRMATION";
  return "PENDING_ADMIN_REVIEW";
}

/** Whether a submission entering `status` counts as confirmed by the team at that moment. */
export function confirmedOnSubmission(input: InitialStatusInput): boolean {
  return input.kind !== "TEAM" && input.hasTeam && submissionStatus(input) === "PENDING_ADMIN_REVIEW";
}

const REVIEW_TRANSITIONS: Record<ReviewDecision, { from: readonly RegistrationStatus[]; to: RegistrationStatus; action: ApprovalAction }> = {
  APPROVE: { from: ["SUBMITTED", "PENDING_ADMIN_REVIEW"], to: "APPROVED", action: "APPROVED" },
  REQUEST_CORRECTION: {
    from: ["SUBMITTED", "PENDING_TEAM_CONFIRMATION", "PENDING_ADMIN_REVIEW"],
    to: "REQUIRES_CORRECTION",
    action: "CORRECTION_REQUESTED",
  },
  REJECT: {
    from: ["SUBMITTED", "PENDING_TEAM_CONFIRMATION", "PENDING_ADMIN_REVIEW", "REQUIRES_CORRECTION"],
    to: "REJECTED",
    action: "REJECTED",
  },
  SUSPEND: { from: ["APPROVED"], to: "SUSPENDED", action: "SUSPENDED" },
  REINSTATE: { from: ["SUSPENDED"], to: "APPROVED", action: "REINSTATED" },
};

/** The status and history action a staff decision produces, or null when it is not allowed from `current`. */
export function reviewTransition(
  current: RegistrationStatus,
  decision: ReviewDecision,
): { to: RegistrationStatus; action: ApprovalAction } | null {
  const rule = REVIEW_TRANSITIONS[decision];
  return rule.from.includes(current) ? { to: rule.to, action: rule.action } : null;
}

/** Decisions staff can take on a registration in `current`, in display order. */
export function availableDecisions(current: RegistrationStatus): ReviewDecision[] {
  return REVIEW_DECISIONS.filter((decision) => reviewTransition(current, decision) !== null);
}

/** Decisions that must carry an explanation for the applicant. */
export function decisionNeedsNotes(decision: ReviewDecision): boolean {
  return decision === "REQUEST_CORRECTION" || decision === "REJECT" || decision === "SUSPEND";
}

/** Applicants may withdraw while the application is still open. */
export function canWithdraw(status: RegistrationStatus): boolean {
  return isPendingStatus(status) || status === "REQUIRES_CORRECTION";
}

/** Applicants may edit their details only when the organisers asked for corrections. */
export function canResubmit(status: RegistrationStatus): boolean {
  return status === "REQUIRES_CORRECTION";
}

export function canTeamDecide(status: RegistrationStatus): boolean {
  return status === "PENDING_TEAM_CONFIRMATION";
}

/** Documents are accepted or rejected while the application is still being reviewed. */
export function canReviewDocuments(status: RegistrationStatus): boolean {
  return isPendingStatus(status);
}

export type DocumentBlocker = "PENDING" | "REJECTED";

export const DOCUMENT_BLOCKER_MESSAGE: Record<DocumentBlocker, string> = {
  PENDING: "Accept or reject each document before approving.",
  REJECTED: "A document on this application was not accepted. Ask for corrections so it can be replaced.",
};

export interface ReviewableDocument {
  type: string;
  status: DocumentStatus;
  uploadedAt: Date;
}

/**
 * What stops an application's documents from allowing approval, or null when every
 * current document is accepted. Only the newest upload of each type counts, because a
 * resubmission replaces a rejected file with a new one and keeps the old row as history.
 */
export function documentApprovalBlocker(documents: readonly ReviewableDocument[]): DocumentBlocker | null {
  const newest = new Map<string, ReviewableDocument>();
  for (const document of documents) {
    const current = newest.get(document.type);
    if (!current || document.uploadedAt > current.uploadedAt) newest.set(document.type, document);
  }
  const statuses = [...newest.values()].map((document) => document.status);
  if (statuses.includes("REJECTED")) return "REJECTED";
  if (statuses.includes("PENDING")) return "PENDING";
  return null;
}

export interface SelfReviewSubject {
  submittedById: string | null;
  /** Account linked to the participant (their own login), if any. */
  participantUserId: string | null;
  /** Users who manage the team the registration belongs to or is affiliated with. */
  teamManagerIds: readonly string[];
}

/**
 * Staff must not decide on applications they are personally involved in: their own
 * participant record, one they submitted, or one for a team they manage.
 */
export function isSelfReview(actorId: string, subject: SelfReviewSubject): boolean {
  return (
    subject.submittedById === actorId || subject.participantUserId === actorId || subject.teamManagerIds.includes(actorId)
  );
}
