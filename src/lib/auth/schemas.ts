import { z } from "zod";
import { MAX_PASSWORD_LENGTH, passwordProblems } from "@/lib/auth/password";
import { isWellFormedResetToken } from "@/lib/auth/tokens";
import { normalizePhone } from "@/lib/phone";

const PASSWORDS_DIFFER = "The passwords do not match.";

export const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "That email address is too long.")
  .email("Enter a valid email address.");

const nameField = z
  .string()
  .trim()
  .min(2, "Enter your full name.")
  .max(120, "Use at most 120 characters.");

/** New passwords must meet the platform policy (see passwordProblems). */
const newPasswordField = z.string().superRefine((value, ctx) => {
  for (const message of passwordProblems(value)) ctx.addIssue({ code: "custom", message });
});

/** Existing passwords are only length-checked: older policies may have allowed other shapes. */
const existingPasswordField = z
  .string()
  .min(1, "Enter your current password.")
  .max(MAX_PASSWORD_LENGTH, "That password is too long.");

const optionalPhoneField = z
  .string()
  .trim()
  .max(32, "That phone number is too long.")
  .transform((value, ctx) => {
    if (value.length === 0) return null;
    const phone = normalizePhone(value);
    if (!phone) {
      ctx.addIssue({ code: "custom", message: "Enter a valid phone number, for example 024 123 4567." });
      return z.NEVER;
    }
    return phone;
  });

export const signupSchema = z
  .object({
    name: nameField,
    email: emailField,
    phone: optionalPhoneField,
    password: newPasswordField,
    confirmPassword: z.string(),
    privacyConsent: z.literal("on", { message: "Please confirm you have read the privacy notice." }),
  })
  .refine((data) => data.password === data.confirmPassword, { path: ["confirmPassword"], message: PASSWORDS_DIFFER });

export const forgotPasswordSchema = z.object({ email: emailField });

export const resetPasswordSchema = z
  .object({
    token: z.string().refine(isWellFormedResetToken, "This reset link is not valid."),
    password: newPasswordField,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, { path: ["confirmPassword"], message: PASSWORDS_DIFFER });

export const changePasswordSchema = z
  .object({
    currentPassword: existingPasswordField,
    password: newPasswordField,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, { path: ["confirmPassword"], message: PASSWORDS_DIFFER })
  .refine((data) => data.password !== data.currentPassword, {
    path: ["password"],
    message: "Choose a password that is different from your current one.",
  });

export const profileSchema = z.object({ name: nameField, phone: optionalPhoneField });

export const statusLookupSchema = z.object({
  reference: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9-]{3,39}$/, "Enter the reference exactly as it appears on your confirmation."),
  email: emailField,
});

export type SignupInput = z.infer<typeof signupSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;

/** Text values of a submitted form. Files and repeated keys are ignored. */
export function formText(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && !(key in values)) values[key] = value;
  }
  return values;
}
