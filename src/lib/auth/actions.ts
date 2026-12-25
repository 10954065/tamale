"use server";

import { AuthError, CredentialsSignin } from "next-auth";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/lib/auth/auth";
import {
  CHANGE_PASSWORD_PATH,
  actionUser,
  canAccessAdmin,
  invalidateUserSessions,
  readCurrentUser,
} from "@/lib/auth/session";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  formText,
  profileSchema,
  resetPasswordSchema,
  signupSchema,
} from "@/lib/auth/schemas";
import { invalidForm, runFormAction, type FormState } from "@/lib/actions";
import { writeAudit } from "@/lib/audit";
import { formatPhone } from "@/lib/phone";
import { enforceIpRateLimit, enforceRateLimit, rateLimit } from "@/lib/rate-limit";
import { clientIpHash, hashIdentifier } from "@/lib/request";
import { safeCallbackPath } from "@/lib/safe-redirect";
import { createAccount, updateProfile } from "@/services/account/accounts";
import {
  changePassword,
  isPasswordChangePending,
  requestPasswordReset,
  resetPasswordWithToken,
} from "@/services/account/passwords";

const MINUTE = 60;
const HOUR = 60 * MINUTE;

const RESET_REQUESTED_MESSAGE =
  "If an account exists for that email address, we have sent a link to reset the password. The link expires in 60 minutes. Check your spam folder if it does not arrive.";

function pick(values: Record<string, string>, keys: string[]): Record<string, string> {
  return Object.fromEntries(keys.map((key) => [key, values[key] ?? ""]));
}

/**
 * Signs in with email and password. Errors never reveal whether the email exists.
 * On success goes to the (sanitised) callback path, or to change a temporary password.
 */
export async function loginAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  const values = formText(formData);
  const echo = { email: (values.email ?? "").trim() };
  if (!echo.email || !values.password) {
    return { ok: false, message: "Enter your email address and password.", values: echo };
  }
  const email = echo.email.toLowerCase();
  try {
    await signIn("credentials", { email, password: values.password, redirect: false });
  } catch (error) {
    if (error instanceof CredentialsSignin && error.code === "rate_limited") {
      return { ok: false, message: "Too many sign-in attempts. Please wait 15 minutes and try again.", values: echo };
    }
    if (error instanceof AuthError) {
      return { ok: false, message: "The email address or password is incorrect.", values: echo };
    }
    throw error;
  }
  // The page redirected to is rendered inside this action's response, so the proxy
  // never sees it: accounts on a temporary password go straight to change it.
  const pendingChange = await isPasswordChangePending(email);
  redirect(pendingChange ? CHANGE_PASSWORD_PATH : safeCallbackPath(values.callbackUrl, "/portal"));
}

export async function signupAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  const values = formText(formData);
  const echo = pick(values, ["name", "email", "phone", "privacyConsent"]);
  return runFormAction(echo, async () => {
    const ipHash = await clientIpHash();
    await enforceIpRateLimit("signup", ipHash, 5, HOUR);
    await enforceRateLimit("signup:global", 300, HOUR);

    const parsed = signupSchema.safeParse(values);
    if (!parsed.success) return invalidForm(parsed.error, echo);

    const result = await createAccount(parsed.data, ipHash);
    if (!result.ok) {
      return {
        ok: false,
        message: "An account already uses this email address. Sign in instead, or reset your password if you have forgotten it.",
        fieldErrors: { email: ["This email address is already registered."] },
        values: echo,
      };
    }

    // A visitor sent here from a registration form goes straight back to it.
    const destination = safeCallbackPath(values.callbackUrl, "/portal/dashboard");
    try {
      await signIn("credentials", { email: parsed.data.email, password: parsed.data.password, redirectTo: destination });
    } catch (error) {
      if (error instanceof AuthError) redirect(`/portal/login?created=1&callbackUrl=${encodeURIComponent(destination)}`);
      throw error;
    }
    return { ok: true };
  });
}

/** Reset emails per address and requester, then per address from anyone, per hour. */
const RESET_EMAILS_PER_REQUESTER = 3;
const RESET_EMAILS_PER_ACCOUNT = 6;

/**
 * Silent caps so the form cannot flood an inbox. The per-requester cap is checked
 * first and only allowed requests count towards the address's overall cap, so one
 * requester cannot use up the owner's allowance alone.
 */
async function mayEmailResetLink(email: string, ipHash: string | null): Promise<boolean> {
  const account = hashIdentifier(email);
  if (ipHash) {
    const perRequester = await rateLimit(`password-reset:ipacct:${ipHash}:${account}`, RESET_EMAILS_PER_REQUESTER, HOUR);
    if (!perRequester.allowed) return false;
  }
  const perAccount = await rateLimit(`password-reset:acct:${account}`, RESET_EMAILS_PER_ACCOUNT, HOUR);
  return perAccount.allowed;
}

/** Always answers with the same message, so it cannot be used to discover accounts. */
export async function forgotPasswordAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  const values = formText(formData);
  const echo = pick(values, ["email"]);
  return runFormAction(echo, async () => {
    const parsed = forgotPasswordSchema.safeParse(values);
    if (!parsed.success) return invalidForm(parsed.error, echo);

    const ipHash = await clientIpHash();
    await enforceIpRateLimit("password-reset", ipHash, 10, 15 * MINUTE);
    if (await mayEmailResetLink(parsed.data.email, ipHash)) requestPasswordReset(parsed.data.email, ipHash);
    return { ok: true, message: RESET_REQUESTED_MESSAGE };
  });
}

export async function resetPasswordAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  const values = formText(formData);
  return runFormAction(undefined, async () => {
    const ipHash = await clientIpHash();
    await enforceIpRateLimit("password-reset-confirm", ipHash, 20, 15 * MINUTE);

    const parsed = resetPasswordSchema.safeParse(values);
    if (!parsed.success) return invalidForm(parsed.error);

    const outcome = await resetPasswordWithToken(parsed.data.token, parsed.data.password, ipHash);
    if (outcome === "INVALID") {
      return { ok: false, message: "This reset link has expired or has already been used. Please request a new one." };
    }
    redirect("/portal/login?reset=1");
  });
}

/**
 * Changes the password (also used for the forced first-sign-in change). Every
 * session is invalidated, then this device is signed straight back in.
 */
export async function changePasswordAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  const values = formText(formData);
  return runFormAction(undefined, async () => {
    const user = await actionUser({ allowPendingPasswordChange: true });
    await enforceRateLimit(`password-change:${user.id}`, 10, 15 * MINUTE);

    const parsed = changePasswordSchema.safeParse(values);
    if (!parsed.success) return invalidForm(parsed.error);

    const ipHash = await clientIpHash();
    const { email } = await changePassword(user.id, parsed.data.currentPassword, parsed.data.password, ipHash);
    // Straight to the final page rather than /portal, which redirects again on the client:
    // that second hop can reuse portal layouts the browser cached while the temporary
    // password was in force, and those still redirect back here.
    const destination = canAccessAdmin(user) ? "/admin" : "/portal/dashboard";
    try {
      await signIn("credentials", { email, password: parsed.data.password, redirectTo: destination });
    } catch (error) {
      if (error instanceof AuthError) redirect("/portal/login?changed=1");
      throw error;
    }
    return { ok: true };
  });
}

export async function updateProfileAction(_previous: FormState | null, formData: FormData): Promise<FormState> {
  const values = formText(formData);
  const echo = pick(values, ["name", "phone"]);
  return runFormAction(echo, async () => {
    const user = await actionUser();
    const parsed = profileSchema.safeParse(values);
    if (!parsed.success) return invalidForm(parsed.error, echo);

    await updateProfile(user.id, parsed.data, await clientIpHash());
    refresh();
    return {
      ok: true,
      message: "Your details have been saved.",
      values: { name: parsed.data.name, phone: formatPhone(parsed.data.phone) },
    };
  });
}

/**
 * Signs out and invalidates the session server-side, so a copied session cookie
 * stops working immediately (this also signs the user out on other devices).
 */
export async function signOutAction(): Promise<void> {
  const user = await readCurrentUser();
  if (user) {
    await invalidateUserSessions(user.id);
    await writeAudit({
      actorId: user.id,
      action: "auth.logout",
      entityType: "User",
      entityId: user.id,
      summary: "Signed out",
      ipHash: await clientIpHash(),
    });
  }
  await signOut({ redirectTo: "/" });
}
