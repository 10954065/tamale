"use client";

import { type ReactNode, useId, useState } from "react";
import { Check, LoaderCircle, X } from "lucide-react";
import { FormAlert } from "@/components/account/form-controls";
import { ChoiceCards, useManualAction } from "@/components/registration/fields";
import type { RegistrationKind } from "@/generated/prisma/enums";
import { reviewDocumentAction, reviewDuplicateAction, reviewRegistrationAction } from "@/lib/registrations/actions";
import { decisionNeedsNotes, type ReviewDecision } from "@/lib/registrations/workflow";
import { cn } from "@/lib/utils";

const DECISION_COPY: Record<ReviewDecision, { label: string; description: (kind: RegistrationKind) => string }> = {
  APPROVE: {
    label: "Approve",
    description: (kind) =>
      kind === "TEAM"
        ? "The entry is complete and eligible. The manager is notified and can add players and officials."
        : "Details and documents check out. The applicant becomes eligible for accreditation.",
  },
  REQUEST_CORRECTION: { label: "Ask for corrections", description: () => "Send it back with a note saying exactly what to change." },
  REJECT: { label: "Reject", description: () => "Close the application. The applicant sees the reason you give." },
  SUSPEND: { label: "Suspend", description: () => "Withdraw the approval for now, for example during a disciplinary matter." },
  REINSTATE: { label: "Reinstate", description: () => "Restore the approval after a suspension." },
};

const TEXTAREA_CLASS =
  "w-full rounded-lg border border-sand-400 bg-white px-3 py-2 text-sm text-charcoal outline-none focus-visible:border-forest-600 focus-visible:ring-3 focus-visible:ring-ring/40 aria-invalid:border-danger";

function NotesField({
  id,
  label,
  hint,
  required,
  errors,
  defaultValue,
}: {
  id: string;
  label: string;
  hint: string;
  required: boolean;
  errors?: string[];
  defaultValue?: string;
}) {
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-charcoal">
        {label}
        {required ? null : <span className="font-normal text-charcoal-500"> (optional)</span>}
      </label>
      <p id={hintId} className="text-xs text-charcoal-500">
        {hint}
      </p>
      <textarea
        id={id}
        name="notes"
        rows={3}
        maxLength={1000}
        required={required}
        defaultValue={defaultValue}
        aria-invalid={errors?.length ? true : undefined}
        aria-describedby={errors?.length ? `${hintId} ${errorId}` : hintId}
        className={TEXTAREA_CLASS}
      />
      {errors?.length ? (
        <p id={errorId} className="text-sm text-danger">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}

function SubmitButton({
  pending,
  children,
  tone = "primary",
  disabled = false,
}: {
  pending: boolean;
  children: ReactNode;
  tone?: "primary" | "danger";
  disabled?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className={cn(
        "inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 font-display text-sm font-bold uppercase tracking-wide transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60",
        tone === "primary" ? "bg-forest-800 text-cream hover:bg-forest-700" : "bg-danger text-white hover:bg-danger/90",
      )}
    >
      {pending ? <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden /> : null}
      {children}
    </button>
  );
}

/** Decision panel: the allowed transitions for the current status, with notes where the applicant must be told why. */
export function ReviewDecisionForm({
  registrationId,
  kind,
  status,
  decisions,
}: {
  registrationId: string;
  kind: RegistrationKind;
  status: string;
  decisions: ReviewDecision[];
}) {
  const { state, pending, onSubmit, formRef, errors } = useManualAction(reviewRegistrationAction);
  const [choice, setChoice] = useState<string>(decisions.length === 1 ? decisions[0]! : "");
  const notesId = useId();
  // After a decision the status changes and so do the allowed decisions; drop a stale choice.
  const decision = decisions.includes(choice as ReviewDecision) ? (choice as ReviewDecision) : null;
  const needsNotes = decision ? decisionNeedsNotes(decision) : false;

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-4">
      <input type="hidden" name="registrationId" value={registrationId} />
      <FormAlert state={state} />
      <ChoiceCards
        name="decision"
        legend="Decision"
        value={decision ?? ""}
        onValueChange={setChoice}
        options={decisions.map((value) => ({ value, label: DECISION_COPY[value].label, description: DECISION_COPY[value].description(kind) }))}
      />
      {errors.decision?.length ? <p className="text-sm text-danger">{errors.decision[0]}</p> : null}
      {decision ? (
        <NotesField
          key={`${status}-${decision}`}
          id={notesId}
          label={needsNotes ? "Note for the applicant" : "Internal note"}
          hint={
            needsNotes
              ? "Sent to the applicant by email and shown in their portal. Be specific and courteous."
              : "Kept in the review history for the registration team. The applicant does not see it."
          }
          required={needsNotes}
          errors={errors.notes}
          defaultValue={state?.ok ? undefined : state?.values?.notes}
        />
      ) : null}
      <SubmitButton pending={pending} disabled={!decision} tone={decision === "REJECT" || decision === "SUSPEND" ? "danger" : "primary"}>
        {decision ? DECISION_COPY[decision].label : "Choose a decision"}
      </SubmitButton>
    </form>
  );
}

/** Accept or reject one uploaded document. Rejecting needs a note so the applicant can replace it. */
export function DocumentReviewForm({ documentId, currentStatus }: { documentId: string; currentStatus: string }) {
  const { state, pending, onSubmit, formRef, errors } = useManualAction(reviewDocumentAction);
  const [rejecting, setRejecting] = useState(false);
  const notesId = useId();
  if (!rejecting) {
    return (
      <form ref={formRef} onSubmit={onSubmit} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="documentId" value={documentId} />
        <input type="hidden" name="status" value="ACCEPTED" />
        {currentStatus !== "ACCEPTED" ? (
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-forest-800 px-3 text-xs font-semibold text-cream hover:bg-forest-700 disabled:opacity-70"
          >
            {pending ? <LoaderCircle className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden /> : <Check className="size-3.5" aria-hidden />}
            Accept
          </button>
        ) : null}
        {currentStatus !== "REJECTED" ? (
          <button
            type="button"
            onClick={() => setRejecting(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-sand-400 bg-white px-3 text-xs font-semibold text-charcoal hover:bg-sand-200/50"
          >
            <X className="size-3.5" aria-hidden /> Not accepted
          </button>
        ) : null}
        {state && !state.ok ? (
          <p role="alert" className="basis-full text-sm text-danger">
            {state.message}
          </p>
        ) : null}
      </form>
    );
  }
  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-3 rounded-lg bg-cream-50 p-3">
      <input type="hidden" name="documentId" value={documentId} />
      <input type="hidden" name="status" value="REJECTED" />
      <NotesField
        id={notesId}
        label="What is wrong with it"
        hint="Shown to the applicant so they can upload a replacement."
        required
        errors={errors.notes}
        defaultValue={state?.values?.notes}
      />
      <FormAlert state={state?.ok ? null : state} />
      <div className="flex gap-2">
        <SubmitButton pending={pending} tone="danger">
          Mark not accepted
        </SubmitButton>
        <button type="button" onClick={() => setRejecting(false)} className="h-10 px-3 text-sm font-semibold text-forest-800 hover:underline">
          Cancel
        </button>
      </div>
    </form>
  );
}

/** Resolve a possible-duplicate flag: different people, or the same person registered twice. */
export function DuplicateReviewForm({ flagId }: { flagId: string }) {
  const { state, pending, onSubmit, formRef, errors } = useManualAction(reviewDuplicateAction);
  const [status, setStatus] = useState("");
  const notesId = useId();
  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-3">
      <input type="hidden" name="flagId" value={flagId} />
      <ChoiceCards
        name="status"
        legend="Outcome"
        value={status}
        onValueChange={setStatus}
        options={[
          { value: "DISMISSED", label: "Different people", description: "The match is a coincidence. Clears the flag." },
          { value: "CONFIRMED", label: "Same person", description: "Registered twice. Reject or withdraw one of the applications." },
        ]}
      />
      {status ? (
        <NotesField
          id={notesId}
          label="Finding"
          hint="Recorded in the review history, for example which record is kept."
          required={status === "CONFIRMED"}
          errors={errors.notes}
          defaultValue={state?.ok ? undefined : state?.values?.notes}
        />
      ) : null}
      <FormAlert state={state} />
      <SubmitButton pending={pending} disabled={!status}>
        Save outcome
      </SubmitButton>
    </form>
  );
}
