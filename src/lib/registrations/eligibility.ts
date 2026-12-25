import type { CategoryGender, Gender } from "@/generated/prisma/enums";

/** Whole years between a date of birth and a reference date (both compared as UTC calendar days). */
export function ageOn(dateOfBirth: Date, referenceDate: Date): number {
  let age = referenceDate.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const beforeBirthday =
    referenceDate.getUTCMonth() < dateOfBirth.getUTCMonth() ||
    (referenceDate.getUTCMonth() === dateOfBirth.getUTCMonth() && referenceDate.getUTCDate() < dateOfBirth.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

export interface AgeLimits {
  min: number | null;
  max: number | null;
}

/**
 * The tighter of the category's and the tournament's age limits. A category can
 * narrow the tournament rule (e.g. Under-19) but never widen it.
 */
export function effectiveAgeLimits(category: AgeLimits, settings: AgeLimits): AgeLimits {
  const pick = (a: number | null, b: number | null, choose: (x: number, y: number) => number): number | null =>
    a === null ? b : b === null ? a : choose(a, b);
  return { min: pick(category.min, settings.min, Math.max), max: pick(category.max, settings.max, Math.min) };
}

/** Why a player is outside the age limits on the reference date, or null when eligible. */
export function ageProblem(dateOfBirth: Date, referenceDate: Date, limits: AgeLimits): string | null {
  const age = ageOn(dateOfBirth, referenceDate);
  if (age < 0) return "The date of birth cannot be in the future.";
  if (limits.min !== null && age < limits.min) return `Players must be at least ${limits.min} years old when the tournament starts.`;
  if (limits.max !== null && age > limits.max) return `Players must be ${limits.max} years old or younger when the tournament starts.`;
  return null;
}

/** Whether a player of `gender` may play in a category of `categoryGender`. */
export function genderAllowed(categoryGender: CategoryGender, gender: Gender): boolean {
  return categoryGender === "MIXED" || categoryGender === gender;
}

/** Jersey numbers already used by active players of the team, excluding the player being edited. */
export function jerseyTaken(jerseyNumber: number, taken: readonly { participantId: string; jerseyNumber: number }[], selfId?: string): boolean {
  return taken.some((entry) => entry.jerseyNumber === jerseyNumber && entry.participantId !== selfId);
}
