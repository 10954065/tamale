"use server";

import { formText, statusLookupSchema } from "@/lib/auth/schemas";
import { invalidForm, runFormAction, type FormState } from "@/lib/actions";
import { enforceIpRateLimit, enforceRateLimit } from "@/lib/rate-limit";
import { clientIpHash, hashIdentifier } from "@/lib/request";
import { lookupRegistrationStatus, type RegistrationStatusSummary } from "@/services/registrations/status";

const MINUTE = 60;
const HOUR = 60 * MINUTE;

const NOT_FOUND_MESSAGE =
  "We could not find a registration with that reference and email address. Check both: the email must be the one given on the registration.";

export interface StatusLookupState extends FormState {
  result?: RegistrationStatusSummary;
}

/**
 * Public registration status lookup. Limited per address and per reference so neither
 * references nor the email behind a known reference can be guessed by repetition.
 */
export async function registrationStatusAction(
  _previous: StatusLookupState | null,
  formData: FormData,
): Promise<StatusLookupState> {
  const values = formText(formData);
  const echo = { reference: values.reference ?? "", email: values.email ?? "" };
  return runFormAction<StatusLookupState>(echo, async () => {
    const parsed = statusLookupSchema.safeParse(values);
    if (!parsed.success) return invalidForm(parsed.error, echo);

    await enforceIpRateLimit("status-lookup", await clientIpHash(), 20, 15 * MINUTE);
    await enforceRateLimit(`status-lookup:ref:${hashIdentifier(parsed.data.reference)}`, 10, HOUR);

    const result = await lookupRegistrationStatus(parsed.data.reference, parsed.data.email);
    if (!result) return { ok: false, message: NOT_FOUND_MESSAGE, values: echo };
    return { ok: true, values: echo, result };
  });
}
