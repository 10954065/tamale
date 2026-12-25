"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { AppError, runFormAction, type FormState } from "@/lib/actions";
import { formText } from "@/lib/auth/schemas";
import { actionUser } from "@/lib/auth/session";
import { CACHE_TAGS, teamTag } from "@/lib/cache-tags";
import { submittedFile } from "@/lib/files/upload";
import {
  coachRegistrationSchema,
  documentReviewSchema,
  duplicateReviewSchema,
  officialRegistrationSchema,
  playerRegistrationSchema,
  reviewDecisionSchema,
  teamDecisionSchema,
  teamRegistrationSchema,
  withdrawSchema,
} from "@/lib/registrations/schemas";
import { clientIpHash } from "@/lib/request";
import { decideTeamMembership, reviewDocument, reviewDuplicateFlag, reviewRegistration, withdrawRegistration } from "@/services/registrations/decisions";
import type { ParticipantFormKind, ParticipantInput } from "@/services/registrations/participant-rules";
import { resubmitParticipantRegistration, submitParticipantRegistration } from "@/services/registrations/participants";
import { resubmitTeamRegistration, submitTeamRegistration } from "@/services/registrations/teams";

const RECORD_ID = /^[a-z0-9]{20,40}$/;

/** The application being corrected, if any. A malformed id is refused, never treated as a new submission. */
function correctionId(value: string | undefined): string | undefined {
  if (!value) return undefined;
  if (!RECORD_ID.test(value)) throw new AppError("This application could not be found.", "NOT_FOUND");
  return value;
}

function successPath(reference: string, resubmitted: boolean): string {
  const query = new URLSearchParams({ reference });
  if (resubmitted) query.set("updated", "1");
  return `/registration/success?${query.toString()}`;
}

/*
 * Registration forms are dispatched manually (not through <form action>), so React does
 * not reset them and chosen files survive a validation error. Submitted values are
 * therefore not echoed back: personal details stay in the browser.
 */

export async function submitTeamAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  return runFormAction(undefined, async () => {
    const user = await actionUser();
    const values = formText(formData);
    const input = teamRegistrationSchema.parse(values);
    const registrationId = correctionId(values.registrationId);
    const submission = {
      input,
      logo: submittedFile(formData.get("logo")),
      affiliationLetter: submittedFile(formData.get("affiliationLetter")),
      ipHash: await clientIpHash(),
    };
    const result = registrationId
      ? await resubmitTeamRegistration(user, registrationId, submission)
      : await submitTeamRegistration(user, submission);
    redirect(successPath(result.reference, Boolean(registrationId)));
  });
}

function parseParticipant(kind: ParticipantFormKind, values: Record<string, string>): ParticipantInput {
  switch (kind) {
    case "PLAYER":
      return { kind, data: playerRegistrationSchema.parse(values) };
    case "COACH":
      return { kind, data: coachRegistrationSchema.parse(values) };
    case "OFFICIAL":
      return { kind, data: officialRegistrationSchema.parse(values) };
  }
}

async function handleParticipant(kind: ParticipantFormKind, formData: FormData): Promise<FormState> {
  return runFormAction(undefined, async () => {
    const user = await actionUser();
    const values = formText(formData);
    const input = parseParticipant(kind, values);
    const registrationId = correctionId(values.registrationId);
    const submission = {
      input,
      forSelf: values.forSelf !== "OTHER",
      photo: submittedFile(formData.get("photo")),
      idDocument: submittedFile(formData.get("idDocument")),
      supportingDocument: submittedFile(formData.get("supportingDocument")),
      ipHash: await clientIpHash(),
    };
    const result = registrationId
      ? await resubmitParticipantRegistration(user, registrationId, submission)
      : await submitParticipantRegistration(user, submission);
    redirect(successPath(result.reference, Boolean(registrationId)));
  });
}

export async function submitPlayerAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  return handleParticipant("PLAYER", formData);
}

export async function submitCoachAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  return handleParticipant("COACH", formData);
}

export async function submitOfficialAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  return handleParticipant("OFFICIAL", formData);
}

// ── Applicant and team manager decisions ─────────────────────────────────────

export async function withdrawRegistrationAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  return runFormAction(undefined, async () => {
    const user = await actionUser();
    const { registrationId } = withdrawSchema.parse(formText(formData));
    await withdrawRegistration(user, registrationId);
    refresh();
    return { ok: true, message: "The application was withdrawn." };
  });
}

export async function teamDecisionAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  return runFormAction(undefined, async () => {
    const user = await actionUser();
    const input = teamDecisionSchema.parse(formText(formData));
    await decideTeamMembership(user, input.registrationId, input.decision, input.reason);
    refresh();
    return {
      ok: true,
      message: input.decision === "CONFIRM" ? "Confirmed. The application is now with the organisers." : "The application was declined.",
    };
  });
}

// ── Staff decisions ──────────────────────────────────────────────────────────

export async function reviewRegistrationAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  const values = formText(formData);
  return runFormAction({ notes: values.notes ?? "" }, async () => {
    const user = await actionUser();
    const input = reviewDecisionSchema.parse(values);
    const result = await reviewRegistration(user, input.registrationId, input.decision, input.notes);
    // Approved teams and players appear on public pages: refresh those caches.
    updateTag(CACHE_TAGS.teams);
    updateTag(CACHE_TAGS.participants);
    for (const teamId of result.teamIds) updateTag(teamTag(teamId));
    refresh();
    return { ok: true, message: "Decision saved. The applicant has been notified." };
  });
}

export async function reviewDocumentAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  const values = formText(formData);
  return runFormAction({ notes: values.notes ?? "" }, async () => {
    const user = await actionUser();
    const input = documentReviewSchema.parse(values);
    await reviewDocument(user, input.documentId, input.status, input.notes);
    refresh();
    return { ok: true, message: input.status === "ACCEPTED" ? "Document accepted." : "Document marked as not accepted." };
  });
}

export async function reviewDuplicateAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  const values = formText(formData);
  return runFormAction({ notes: values.notes ?? "" }, async () => {
    const user = await actionUser();
    const input = duplicateReviewSchema.parse(values);
    await reviewDuplicateFlag(user, input.flagId, input.status, input.notes);
    refresh();
    return { ok: true, message: input.status === "DISMISSED" ? "Marked as different people." : "Confirmed as the same person." };
  });
}
