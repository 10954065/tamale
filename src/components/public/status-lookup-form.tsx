"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormAlert, SubmitButton, TextField } from "@/components/account/form-controls";
import { StatusBadge } from "@/components/portal/portal-ui";
import { formatDate } from "@/lib/format";
import { registrationStatusAction, type StatusLookupState } from "@/lib/registrations/status-action";
import { REGISTRATION_KIND_LABEL, REGISTRATION_STATUS } from "@/lib/status-labels";

const LINK_CLASS = "font-semibold text-forest-800 underline-offset-4 hover:underline";

function StatusResult({ result }: { result: NonNullable<StatusLookupState["result"]> }) {
  const meta = REGISTRATION_STATUS[result.status];
  return (
    <section aria-labelledby="status-result-heading" className="rounded-xl border-2 border-forest-800 bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-display text-xs font-bold uppercase tracking-[0.25em] text-gold-700">
            {REGISTRATION_KIND_LABEL[result.kind]} registration
          </p>
          <h2 id="status-result-heading" className="mt-1 font-mono text-xl font-bold text-forest-950">
            {result.reference}
          </h2>
        </div>
        <StatusBadge meta={meta} />
      </div>
      <p className="mt-4 text-charcoal-700">{meta.guidance}</p>
      <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wider text-charcoal-500">Submitted</dt>
          <dd className="mt-0.5 text-charcoal">{result.submittedAt ? formatDate(result.submittedAt) : "Not submitted yet"}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wider text-charcoal-500">Last updated</dt>
          <dd className="mt-0.5 text-charcoal">{formatDate(result.updatedAt)}</dd>
        </div>
      </dl>
      <p className="mt-5 border-t border-sand-200 pt-4 text-sm text-charcoal-500">
        Documents, notes from the organisers and accreditation are in the{" "}
        <Link href="/portal/login?callbackUrl=%2Fportal%2Fregistrations" className={LINK_CLASS}>
          participant portal
        </Link>
        .
      </p>
    </section>
  );
}

export function StatusLookupForm() {
  const [state, action] = useActionState(registrationStatusAction, null);
  const errors = state?.fieldErrors ?? {};
  return (
    <div className="space-y-6">
      <form action={action} className="space-y-5 rounded-xl border border-sand-400/70 bg-white p-6">
        <FormAlert state={state?.ok ? null : state} />
        <TextField
          name="reference"
          label="Registration reference"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          required
          maxLength={40}
          defaultValue={state?.values?.reference}
          errors={errors.reference}
          hint="Exactly as shown on your registration confirmation."
          className="font-mono uppercase"
        />
        <TextField
          name="email"
          label="Email address"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={state?.values?.email}
          errors={errors.email}
          hint="The email given on the registration."
        />
        <SubmitButton pendingLabel="Checking…">Check status</SubmitButton>
      </form>
      <div aria-live="polite">{state?.ok && state.result ? <StatusResult result={state.result} /> : null}</div>
    </div>
  );
}
