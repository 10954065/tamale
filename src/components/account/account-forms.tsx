"use client";

import Link from "next/link";
import { useActionState, useId } from "react";
import { FormAlert, PasswordField, SubmitButton, TextField } from "@/components/account/form-controls";
import {
  changePasswordAction,
  forgotPasswordAction,
  loginAction,
  resetPasswordAction,
  signupAction,
  updateProfileAction,
} from "@/lib/auth/actions";

const LINK_CLASS = "font-semibold text-forest-800 underline-offset-4 hover:underline";

export function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  const [state, action] = useActionState(loginAction, null);
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <FormAlert state={state} />
      <TextField
        name="email"
        label="Email address"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state?.values?.email}
      />
      <div className="space-y-2">
        <PasswordField name="password" label="Password" autoComplete="current-password" required />
        <p className="text-right text-sm">
          <Link href="/portal/forgot-password" className={LINK_CLASS}>
            Forgot your password?
          </Link>
        </p>
      </div>
      <SubmitButton pendingLabel="Signing in…">Sign in</SubmitButton>
    </form>
  );
}

export function SignupForm({ passwordHint, callbackUrl }: { passwordHint: string; callbackUrl?: string }) {
  const [state, action] = useActionState(signupAction, null);
  const errors = state?.fieldErrors ?? {};
  const consentErrorId = useId();
  const consentError = errors.privacyConsent?.[0];
  return (
    <form action={action} className="space-y-5">
      {callbackUrl ? <input type="hidden" name="callbackUrl" value={callbackUrl} /> : null}
      <FormAlert state={state} />
      <TextField
        name="name"
        label="Full name"
        autoComplete="name"
        required
        defaultValue={state?.values?.name}
        errors={errors.name}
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
        hint="Notifications and password resets are sent here."
      />
      <TextField
        name="phone"
        label="Phone number (optional)"
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        defaultValue={state?.values?.phone}
        errors={errors.phone}
        hint="Only the organisers see this. Used to contact you about your registration."
      />
      <PasswordField
        name="password"
        label="Password"
        autoComplete="new-password"
        required
        errors={errors.password}
        hint={passwordHint}
      />
      <PasswordField
        name="confirmPassword"
        label="Confirm password"
        autoComplete="new-password"
        required
        errors={errors.confirmPassword}
      />
      <div className="space-y-1.5">
        <label className="flex items-start gap-3 text-sm text-charcoal-700">
          <input
            type="checkbox"
            name="privacyConsent"
            required
            defaultChecked={state?.values?.privacyConsent === "on"}
            aria-invalid={consentError ? true : undefined}
            aria-describedby={consentError ? consentErrorId : undefined}
            className="mt-0.5 size-4 shrink-0 accent-forest-800"
          />
          <span>
            I have read the{" "}
            <Link href="/privacy" target="_blank" className={LINK_CLASS}>
              privacy notice
            </Link>{" "}
            and agree to my information being used to manage my tournament registration.
          </span>
        </label>
        {consentError ? (
          <p id={consentErrorId} className="text-sm text-danger">
            {consentError}
          </p>
        ) : null}
      </div>
      <SubmitButton pendingLabel="Creating account…">Create account</SubmitButton>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(forgotPasswordAction, null);
  return (
    <form action={action} className="space-y-5">
      <FormAlert state={state} />
      <TextField
        name="email"
        label="Email address"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state?.values?.email}
        errors={state?.fieldErrors?.email}
      />
      <SubmitButton pendingLabel="Sending link…">Email me a reset link</SubmitButton>
    </form>
  );
}

export function ResetPasswordForm({ token, passwordHint }: { token: string; passwordHint: string }) {
  const [state, action] = useActionState(resetPasswordAction, null);
  const errors = state?.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="token" value={token} />
      <FormAlert state={state} />
      {errors.token?.length ? (
        <p role="alert" className="text-sm text-danger">
          {errors.token[0]}
        </p>
      ) : null}
      <PasswordField
        name="password"
        label="New password"
        autoComplete="new-password"
        required
        errors={errors.password}
        hint={passwordHint}
      />
      <PasswordField
        name="confirmPassword"
        label="Confirm new password"
        autoComplete="new-password"
        required
        errors={errors.confirmPassword}
      />
      <SubmitButton pendingLabel="Saving…">Set new password</SubmitButton>
    </form>
  );
}

export function ChangePasswordForm({ email, forced, passwordHint }: { email: string; forced: boolean; passwordHint: string }) {
  const [state, action] = useActionState(changePasswordAction, null);
  const errors = state?.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-5">
      {/* Lets password managers file the new password under the right account. Not submitted. */}
      <input type="email" autoComplete="username" value={email} readOnly hidden aria-hidden />
      <FormAlert state={state} />
      <PasswordField
        name="currentPassword"
        label={forced ? "Temporary password" : "Current password"}
        autoComplete="current-password"
        required
        errors={errors.currentPassword}
      />
      <PasswordField
        name="password"
        label="New password"
        autoComplete="new-password"
        required
        errors={errors.password}
        hint={passwordHint}
      />
      <PasswordField
        name="confirmPassword"
        label="Confirm new password"
        autoComplete="new-password"
        required
        errors={errors.confirmPassword}
      />
      <SubmitButton pendingLabel="Saving…">Change password</SubmitButton>
    </form>
  );
}

export function ProfileForm({ name, phone }: { name: string; phone: string }) {
  const [state, action] = useActionState(updateProfileAction, null);
  const errors = state?.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-5">
      <FormAlert state={state} />
      <TextField
        name="name"
        label="Full name"
        autoComplete="name"
        required
        defaultValue={state?.values?.name ?? name}
        errors={errors.name}
      />
      <TextField
        name="phone"
        label="Phone number (optional)"
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        defaultValue={state?.values?.phone ?? phone}
        errors={errors.phone}
        hint="Only the organisers see this."
      />
      <SubmitButton pendingLabel="Saving…" className="sm:w-auto">
        Save details
      </SubmitButton>
    </form>
  );
}
