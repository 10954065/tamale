import bcrypt from "bcryptjs";

const BCRYPT_COST = 12;
export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 128;
/** Shown under new-password fields; keep in step with passwordProblems. */
export const PASSWORD_POLICY_HINT = `At least ${MIN_PASSWORD_LENGTH} characters, including a letter and a number. A short phrase is easiest to remember.`;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  // Accounts without a usable hash still pay the bcrypt cost, so timing reveals nothing.
  if (!passwordHash) return verifyAgainstDummy(password);
  return bcrypt.compare(password, passwordHash);
}

let dummyHashPromise: Promise<string> | null = null;

/**
 * Compares against a throwaway hash when a login email is unknown, so that response
 * timing does not reveal whether an account exists.
 */
export async function verifyAgainstDummy(password: string): Promise<false> {
  dummyHashPromise ??= bcrypt.hash("dummy-password-for-timing-safety", BCRYPT_COST);
  await bcrypt.compare(password, await dummyHashPromise);
  return false;
}

export function passwordProblems(password: string): string[] {
  const problems: string[] = [];
  if (password.length < MIN_PASSWORD_LENGTH) problems.push(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
  if (password.length > MAX_PASSWORD_LENGTH) problems.push(`Use at most ${MAX_PASSWORD_LENGTH} characters.`);
  if (!/[A-Za-z]/.test(password)) problems.push("Include at least one letter.");
  if (!/[0-9]/.test(password)) problems.push("Include at least one number.");
  return problems;
}
