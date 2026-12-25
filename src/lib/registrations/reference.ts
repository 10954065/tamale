import { randomBytes } from "node:crypto";
import type { RegistrationKind } from "@/generated/prisma/enums";

/** Crockford base32: no I, L, O or U, so references survive being read out or handwritten. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const RANDOM_LENGTH = 6;
const MAX_PREFIX_LENGTH = 8;

const KIND_LETTER: Record<RegistrationKind, string> = { TEAM: "T", PLAYER: "P", COACH: "C", OFFICIAL: "O" };

/** Public status-lookup format (see statusLookupSchema): references must always match it. */
export const REFERENCE_PATTERN = /^[A-Z0-9][A-Z0-9-]{3,39}$/;

function randomCode(length: number, bytes: Buffer): string {
  let code = "";
  for (let index = 0; index < length; index += 1) code += ALPHABET[bytes[index]! % ALPHABET.length];
  return code;
}

function prefixFrom(abbreviation: string): string {
  const cleaned = abbreviation.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, MAX_PREFIX_LENGTH);
  return cleaned.length > 0 ? cleaned : "REG";
}

/**
 * Builds a registration reference such as "NGHT-2027-P-7K3QXM". The random part
 * gives about a billion combinations per kind and year; callers retry on the rare
 * unique-constraint collision. `bytes` is injectable for tests.
 */
export function buildReference(
  abbreviation: string,
  year: number,
  kind: RegistrationKind,
  bytes: Buffer = randomBytes(RANDOM_LENGTH),
): string {
  // 256 is a multiple of 32, so the modulo keeps every symbol equally likely.
  return `${prefixFrom(abbreviation)}-${year}-${KIND_LETTER[kind]}-${randomCode(RANDOM_LENGTH, bytes)}`;
}
