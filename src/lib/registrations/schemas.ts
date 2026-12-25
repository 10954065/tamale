import { z } from "zod";
import { emailField } from "@/lib/auth/schemas";
import { normalizePhone } from "@/lib/phone";
import {
  COACH_ROLES,
  GHANA_REGIONS,
  ID_TYPES,
  isTeamBenchRole,
  MEDIA_TYPES,
  OFFICIAL_FORM_ROLES,
  PLAYING_POSITIONS,
} from "@/lib/registrations/choices";
import { REVIEW_DECISIONS, type ReviewDecision } from "@/lib/registrations/workflow";

export { GHANA_REGIONS, isTeamBenchRole, OFFICIAL_FORM_ROLES, type OfficialFormRole } from "@/lib/registrations/choices";

// ── Field builders ───────────────────────────────────────────────────────────

const requiredText = (label: string, max: number, min = 2) =>
  z
    .string({ message: `Enter the ${label}.` })
    .trim()
    .min(min, `Enter the ${label}.`)
    .max(max, `Use at most ${max} characters.`);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters.`)
    .optional()
    .transform((value) => (value ? value : null));

const PHONE_HINT = "Enter a valid phone number, for example 024 123 4567.";

const requiredPhone = z
  .string({ message: PHONE_HINT })
  .trim()
  .max(32, PHONE_HINT)
  .transform((value, ctx) => {
    const phone = normalizePhone(value);
    if (!phone) {
      ctx.addIssue({ code: "custom", message: PHONE_HINT });
      return z.NEVER;
    }
    return phone;
  });

const optionalPhone = z
  .string()
  .trim()
  .max(32, PHONE_HINT)
  .optional()
  .transform((value, ctx) => {
    if (!value) return null;
    const phone = normalizePhone(value);
    if (!phone) {
      ctx.addIssue({ code: "custom", message: PHONE_HINT });
      return z.NEVER;
    }
    return phone;
  });

const optionalEmail = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined))
  .pipe(emailField.optional())
  .transform((value) => value ?? null);

const recordId = z.string({ message: "Make a selection." }).trim().regex(/^[a-z0-9]{20,40}$/, "Make a selection.");

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A calendar date from <input type="date">, stored at UTC midnight. */
export function parseIsoDay(value: string): Date | null {
  if (!ISO_DAY.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

const birthDate = z
  .string()
  .trim()
  .optional()
  .transform((value, ctx) => {
    if (!value) return null;
    const date = parseIsoDay(value);
    if (!date || date.getUTCFullYear() < 1900) {
      ctx.addIssue({ code: "custom", message: "Enter a valid date of birth." });
      return z.NEVER;
    }
    if (date.getTime() > Date.now()) {
      ctx.addIssue({ code: "custom", message: "The date of birth cannot be in the future." });
      return z.NEVER;
    }
    return date;
  });

const optionalChoice = <const T extends readonly [string, ...string[]]>(values: T, message: string) =>
  z
    .string()
    .optional()
    .transform((value) => (value ? value : undefined))
    .pipe(z.enum(values, { message }).optional())
    .transform((value) => value ?? null);

const consent = (message: string) => z.literal("on", { message });
const optionalFlag = z
  .string()
  .optional()
  .transform((value) => value === "on");

const ID_NUMBER = /^[A-Za-z0-9][A-Za-z0-9 /-]{2,39}$/;

const idNumber = z
  .string()
  .trim()
  .optional()
  .transform((value, ctx) => {
    if (!value) return null;
    if (!ID_NUMBER.test(value)) {
      ctx.addIssue({ code: "custom", message: "Enter the number exactly as printed on the document." });
      return z.NEVER;
    }
    return value.toUpperCase();
  });

const declarations = {
  regulationsAccepted: consent("Please confirm you accept the tournament regulations."),
  accuracyConfirmed: consent("Please confirm the information is accurate."),
  privacyConsent: consent("Please confirm you have read the privacy notice."),
};

// ── Team ─────────────────────────────────────────────────────────────────────

export const teamRegistrationSchema = z.object({
  name: requiredText("team name", 80),
  shortName: optionalText(16),
  categoryId: recordId,
  district: requiredText("district or municipality", 80),
  region: z.enum(GHANA_REGIONS, { message: "Choose a region." }),
  institution: optionalText(120),
  address: optionalText(200),
  managerName: requiredText("team manager's full name", 120),
  managerPhone: requiredPhone,
  managerEmail: emailField,
  altContactName: optionalText(120),
  altContactPhone: optionalPhone,
  ...declarations,
});

export type TeamRegistrationInput = z.infer<typeof teamRegistrationSchema>;

// ── Participants ─────────────────────────────────────────────────────────────

const personFields = {
  firstName: requiredText("first name", 60, 1),
  otherNames: optionalText(80),
  lastName: requiredText("surname", 60, 1),
  dateOfBirth: birthDate,
  gender: optionalChoice(["MALE", "FEMALE"] as const, "Choose a gender."),
  nationality: optionalText(60),
  region: optionalChoice(GHANA_REGIONS, "Choose a region."),
  district: optionalText(80),
  phone: optionalPhone,
  email: optionalEmail,
  idType: optionalChoice(ID_TYPES, "Choose a document type."),
  idNumber,
  emergencyName: optionalText(120),
  emergencyRelationship: optionalText(60),
  emergencyPhone: optionalPhone,
  mediaConsent: optionalFlag,
  ...declarations,
};

type PersonShape = {
  dateOfBirth: Date | null;
  gender: string | null;
  idType: string | null;
  idNumber: string | null;
  emergencyName: string | null;
  emergencyRelationship: string | null;
  emergencyPhone: string | null;
};

function issue(ctx: z.RefinementCtx, path: string, message: string): void {
  ctx.addIssue({ code: "custom", path: [path], message });
}

/** Cross-field rules shared by every participant form. */
function checkPerson(data: PersonShape, ctx: z.RefinementCtx, options: { requireBirthAndGender: boolean; requireEmergency: boolean }): void {
  if (options.requireBirthAndGender) {
    if (!data.dateOfBirth) issue(ctx, "dateOfBirth", "Enter the date of birth.");
    if (!data.gender) issue(ctx, "gender", "Choose a gender.");
  }
  if (data.idNumber && !data.idType) issue(ctx, "idType", "Choose the type of document this number is from.");

  const emergency = [data.emergencyName, data.emergencyRelationship, data.emergencyPhone];
  const anyEmergency = emergency.some(Boolean);
  if (options.requireEmergency || anyEmergency) {
    if (!data.emergencyName) issue(ctx, "emergencyName", "Enter the emergency contact's name.");
    if (!data.emergencyRelationship) issue(ctx, "emergencyRelationship", "Enter how they are related.");
    if (!data.emergencyPhone) issue(ctx, "emergencyPhone", "Enter the emergency contact's phone number.");
  }
}

export const playerRegistrationSchema = z
  .object({
    ...personFields,
    teamId: recordId,
    jerseyNumber: z.coerce
      .number({ message: "Enter a jersey number between 1 and 99." })
      .int("Enter a whole number.")
      .min(1, "Enter a jersey number between 1 and 99.")
      .max(99, "Enter a jersey number between 1 and 99."),
    position: z.enum(PLAYING_POSITIONS, { message: "Choose a playing position." }),
    heightCm: z
      .string()
      .trim()
      .optional()
      .transform((value, ctx) => {
        if (!value) return null;
        const height = Number(value);
        if (!Number.isInteger(height) || height < 100 || height > 240) {
          ctx.addIssue({ code: "custom", message: "Enter a height in centimetres, for example 182." });
          return z.NEVER;
        }
        return height;
      }),
  })
  .superRefine((data, ctx) => checkPerson(data, ctx, { requireBirthAndGender: true, requireEmergency: true }));

export type PlayerRegistrationInput = z.infer<typeof playerRegistrationSchema>;

export const coachRegistrationSchema = z
  .object({
    ...personFields,
    teamId: recordId,
    coachRole: z.enum(COACH_ROLES, { message: "Choose head or assistant coach." }),
    coachingLevel: optionalText(80),
    licenceNumber: optionalText(60),
    qualifications: optionalText(500),
  })
  .superRefine((data, ctx) => {
    checkPerson(data, ctx, { requireBirthAndGender: false, requireEmergency: true });
    if (!data.phone) issue(ctx, "phone", "Enter a phone number the organisers can reach you on.");
  });

export type CoachRegistrationInput = z.infer<typeof coachRegistrationSchema>;

export const officialRegistrationSchema = z
  .object({
    ...personFields,
    officialRole: z.enum(OFFICIAL_FORM_ROLES, { message: "Choose the role you are applying for." }),
    teamId: z
      .string()
      .trim()
      .optional()
      .transform((value) => (value ? value : null))
      .pipe(recordId.nullable()),
    organisation: optionalText(120),
    licenceNumber: optionalText(60),
    qualifications: optionalText(500),
    refereeGrade: optionalText(60),
    mediaOutlet: optionalText(120),
    mediaType: optionalChoice(MEDIA_TYPES, "Choose the type of media."),
    pressCardNumber: optionalText(60),
    department: optionalText(80),
    title: optionalText(80),
    portfolio: optionalText(80),
  })
  .superRefine((data, ctx) => {
    checkPerson(data, ctx, { requireBirthAndGender: false, requireEmergency: false });
    if (!data.phone) issue(ctx, "phone", "Enter a phone number the organisers can reach you on.");
    if (isTeamBenchRole(data.officialRole) && !data.teamId) issue(ctx, "teamId", "Choose the team you are part of.");
    if (data.officialRole === "MEDIA_REPRESENTATIVE") {
      if (!data.mediaOutlet) issue(ctx, "mediaOutlet", "Enter the media house you represent.");
      if (!data.mediaType) issue(ctx, "mediaType", "Choose the type of media.");
    }
    if (data.officialRole === "REFEREE" && !data.refereeGrade) issue(ctx, "refereeGrade", "Enter your refereeing grade or level.");
    if (data.officialRole === "TEAM_DOCTOR" && !data.licenceNumber) {
      issue(ctx, "licenceNumber", "Enter your medical registration or licence number.");
    }
  });

export type OfficialRegistrationInput = z.infer<typeof officialRegistrationSchema>;

/** Role-specific details kept in Official.details (only the fields relevant to the role). */
export function officialDetails(input: OfficialRegistrationInput): Record<string, string> {
  const pick = (entries: [string, string | null][]) =>
    Object.fromEntries(entries.filter((entry): entry is [string, string] => Boolean(entry[1])));
  switch (input.officialRole) {
    case "REFEREE":
      return pick([["refereeGrade", input.refereeGrade]]);
    case "MEDIA_REPRESENTATIVE":
      return pick([
        ["mediaOutlet", input.mediaOutlet],
        ["mediaType", input.mediaType],
        ["pressCardNumber", input.pressCardNumber],
      ]);
    case "TOURNAMENT_STAFF":
      return pick([["department", input.department]]);
    case "VIP":
      return pick([["title", input.title]]);
    case "ORGANISING_COMMITTEE":
      return pick([["portfolio", input.portfolio]]);
    default:
      return {};
  }
}

// ── Reviews ──────────────────────────────────────────────────────────────────

export const reviewDecisionSchema = z.object({
  registrationId: recordId,
  decision: z.enum(REVIEW_DECISIONS as [ReviewDecision, ...ReviewDecision[]], { message: "Choose a decision." }),
  notes: optionalText(1000),
});

export const teamDecisionSchema = z.object({
  registrationId: recordId,
  decision: z.enum(["CONFIRM", "DECLINE"], { message: "Choose confirm or decline." }),
  reason: optionalText(500),
});

export const documentReviewSchema = z.object({
  documentId: recordId,
  status: z.enum(["ACCEPTED", "REJECTED"], { message: "Choose accept or reject." }),
  notes: optionalText(500),
});

export const duplicateReviewSchema = z.object({
  flagId: recordId,
  status: z.enum(["DISMISSED", "CONFIRMED"], { message: "Choose a resolution." }),
  notes: optionalText(500),
});

export const withdrawSchema = z.object({ registrationId: recordId });
