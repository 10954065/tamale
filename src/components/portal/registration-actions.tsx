"use client";

import { type ReactNode, useActionState, useId, useState } from "react";
import { Check, LoaderCircle, Undo2, X } from "lucide-react";
import { FormAlert } from "@/components/account/form-controls";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { FormState } from "@/lib/actions";
import { teamDecisionAction, withdrawRegistrationAction } from "@/lib/registrations/actions";

type FormAction = (previous: FormState | null, formData: FormData) => Promise<FormState>;

/** useActionState wrapper that closes a dialog once the action succeeds. */
function useDialogAction(action: FormAction) {
  const [open, setOpen] = useState(false);
  const [state, dispatch, pending] = useActionState(async (previous: FormState | null, formData: FormData) => {
    const result = await action(previous, formData);
    if (result.ok) setOpen(false);
    return result;
  }, null);
  return { open, setOpen, state, dispatch, pending };
}

function PendingIcon({ pending, children }: { pending: boolean; children: ReactNode }) {
  return pending ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : children;
}

/** Withdraw button with a confirmation step; the registration cannot be reopened afterwards. */
export function WithdrawRegistrationButton({ registrationId, subject }: { registrationId: string; subject: string }) {
  const { open, setOpen, state, dispatch, pending } = useDialogAction(withdrawRegistrationAction);
  return (
    <AlertDialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Undo2 aria-hidden /> Withdraw
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <form action={dispatch} className="grid gap-4">
          <input type="hidden" name="registrationId" value={registrationId} />
          <AlertDialogHeader>
            <AlertDialogTitle>Withdraw this application?</AlertDialogTitle>
            <AlertDialogDescription>
              The application for {subject} will be closed and the organisers will stop reviewing it. You would need to submit a new application
              to take part.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <FormAlert state={state?.ok ? null : state} />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Keep it</AlertDialogCancel>
            <Button type="submit" variant="destructive" disabled={pending}>
              <PendingIcon pending={pending}>
                <Undo2 aria-hidden />
              </PendingIcon>
              Withdraw
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function ConfirmMemberButton({ registrationId }: { registrationId: string }) {
  const [state, dispatch, pending] = useActionState(teamDecisionAction, null);
  return (
    <form action={dispatch} className="contents">
      <input type="hidden" name="registrationId" value={registrationId} />
      <input type="hidden" name="decision" value="CONFIRM" />
      <Button type="submit" size="sm" disabled={pending} className="bg-forest-800 text-cream hover:bg-forest-700">
        <PendingIcon pending={pending}>
          <Check aria-hidden />
        </PendingIcon>
        Confirm
      </Button>
      {state && !state.ok ? (
        <p role="alert" className="basis-full text-sm text-danger">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}

function DeclineMemberButton({ registrationId, name }: { registrationId: string; name: string }) {
  const { open, setOpen, state, dispatch, pending } = useDialogAction(teamDecisionAction);
  const reasonId = useId();
  return (
    <AlertDialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm">
          <X aria-hidden /> Decline
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <form action={dispatch} className="grid gap-4">
          <input type="hidden" name="registrationId" value={registrationId} />
          <input type="hidden" name="decision" value="DECLINE" />
          <AlertDialogHeader>
            <AlertDialogTitle>Decline {name}?</AlertDialogTitle>
            <AlertDialogDescription>
              The application is closed and the applicant is told that the team did not confirm them. Only decline people who are not part of
              your squad.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid gap-1.5">
            <label htmlFor={reasonId} className="text-sm font-semibold text-charcoal">
              Reason shared with the applicant <span className="font-normal text-charcoal-500">(optional)</span>
            </label>
            <textarea
              id={reasonId}
              name="reason"
              rows={3}
              maxLength={500}
              className="rounded-lg border border-sand-400 bg-white px-3 py-2 text-sm outline-none focus-visible:border-forest-600 focus-visible:ring-3 focus-visible:ring-ring/40"
            />
          </div>
          <FormAlert state={state?.ok ? null : state} />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <Button type="submit" variant="destructive" disabled={pending}>
              <PendingIcon pending={pending}>
                <X aria-hidden />
              </PendingIcon>
              Decline
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Team manager's confirm / decline controls for an applicant waiting on the team. */
export function TeamDecisionControls({ registrationId, name }: { registrationId: string; name: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ConfirmMemberButton registrationId={registrationId} />
      <DeclineMemberButton registrationId={registrationId} name={name} />
    </div>
  );
}
