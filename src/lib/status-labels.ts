import type {
  AccreditationStatus,
  ApprovalAction,
  DocumentStatus,
  DocumentType,
  RegistrationKind,
  RegistrationStatus,
} from "@/generated/prisma/enums";

export type StatusTone = "neutral" | "progress" | "attention" | "success" | "danger";

/** Badge classes per tone, shared by every status pill. */
export const STATUS_TONE_CLASSES: Record<StatusTone, string> = {
  neutral: "bg-sand-300 text-charcoal-700",
  progress: "bg-info/10 text-info ring-1 ring-info/25",
  attention: "bg-warning/12 text-[#8a5a12] ring-1 ring-warning/30",
  success: "bg-success/10 text-success ring-1 ring-success/25",
  danger: "bg-danger/10 text-danger ring-1 ring-danger/25",
};

export interface StatusMeta {
  label: string;
  tone: StatusTone;
  /** What the applicant should know or do next. Written for the applicant, never staff. */
  guidance: string;
}

export const REGISTRATION_STATUS: Record<RegistrationStatus, StatusMeta> = {
  DRAFT: {
    label: "Draft",
    tone: "neutral",
    guidance: "This application has not been submitted yet. Complete the remaining details and submit it.",
  },
  SUBMITTED: {
    label: "Submitted",
    tone: "progress",
    guidance: "Your application has been received and is waiting to be checked.",
  },
  PENDING_TEAM_CONFIRMATION: {
    label: "Awaiting team confirmation",
    tone: "progress",
    guidance: "Your team manager needs to confirm you belong to the team before the organisers review it.",
  },
  PENDING_ADMIN_REVIEW: {
    label: "Under review",
    tone: "progress",
    guidance: "The registration committee is reviewing your application. You will be notified of the outcome.",
  },
  REQUIRES_CORRECTION: {
    label: "Correction needed",
    tone: "attention",
    guidance: "The organisers asked for changes. Your portal shows what to correct; make the changes and resubmit.",
  },
  APPROVED: {
    label: "Approved",
    tone: "success",
    guidance: "Your registration is approved. Accreditation will be issued by the organisers.",
  },
  REJECTED: {
    label: "Not approved",
    tone: "danger",
    guidance: "This application was not approved. Sign in to the portal for the reason, or contact the organisers.",
  },
  WITHDRAWN: {
    label: "Withdrawn",
    tone: "neutral",
    guidance: "This application was withdrawn and is no longer being considered.",
  },
  SUSPENDED: {
    label: "Suspended",
    tone: "danger",
    guidance: "This registration is suspended. Please contact the organisers.",
  },
};

/** Statuses where the applicant has something to do. */
export function registrationNeedsAction(status: RegistrationStatus): boolean {
  return status === "DRAFT" || status === "REQUIRES_CORRECTION";
}

/** Applicant-facing names of the steps recorded in a registration's history. */
export const APPROVAL_ACTION_LABEL: Record<ApprovalAction, string> = {
  SUBMITTED: "Submitted",
  RESUBMITTED: "Resubmitted with changes",
  TEAM_CONFIRMED: "Confirmed by the team",
  TEAM_DECLINED: "Declined by the team",
  APPROVED: "Approved",
  REJECTED: "Not approved",
  CORRECTION_REQUESTED: "Changes requested",
  WITHDRAWN: "Withdrawn",
  SUSPENDED: "Suspended",
  REINSTATED: "Reinstated",
  AFFILIATION_CHANGED: "Team changed",
};

export const REGISTRATION_KIND_LABEL: Record<RegistrationKind, string> = {
  TEAM: "Team",
  PLAYER: "Player",
  COACH: "Coach",
  OFFICIAL: "Official",
};

export const ACCREDITATION_STATUS: Record<AccreditationStatus, StatusMeta> = {
  ACTIVE: { label: "Active", tone: "success", guidance: "Your badge is valid for the areas printed on it." },
  SUSPENDED: {
    label: "Suspended",
    tone: "attention",
    guidance: "This badge is temporarily suspended and will not be accepted at checkpoints.",
  },
  REVOKED: { label: "Revoked", tone: "danger", guidance: "This badge has been cancelled and is no longer valid." },
};

export const DOCUMENT_STATUS: Record<DocumentStatus, StatusMeta> = {
  PENDING: { label: "Awaiting check", tone: "progress", guidance: "The organisers have not checked this document yet." },
  ACCEPTED: { label: "Accepted", tone: "success", guidance: "This document has been accepted." },
  REJECTED: { label: "Not accepted", tone: "danger", guidance: "Please upload a clearer or valid replacement." },
};

export const DOCUMENT_TYPE_LABEL: Record<DocumentType, string> = {
  ID_DOCUMENT: "Identification document",
  BIRTH_CERTIFICATE: "Birth certificate",
  AFFILIATION_LETTER: "Affiliation letter",
  QUALIFICATION_CERTIFICATE: "Qualification certificate",
  MEDICAL_CLEARANCE: "Medical clearance",
  PRESS_CREDENTIAL: "Press credential",
  OTHER: "Other document",
};
