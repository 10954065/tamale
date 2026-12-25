/**
 * Possible-duplicate scoring for participant registrations. Matches are only ever
 * flagged for a person to review: nothing here rejects or blocks an application.
 */

/** Lower-cased, accent-free, punctuation-free name tokens, sorted so word order does not matter. */
export function normalizePersonName(...parts: (string | null | undefined)[]): string {
  return parts
    .filter((part): part is string => Boolean(part))
    .join(" ")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .toSorted()
    .join(" ");
}

/** Identification numbers compared without spaces, dashes or case (GHA-123 = gha 123). */
export function normalizeIdNumber(value: string | null | undefined): string | null {
  if (!value) return null;
  const compact = value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return compact.length >= 4 ? compact : null;
}

export interface DuplicateCandidate {
  normalizedName: string;
  lastName: string;
  dateOfBirth: Date | null;
  idNumber: string | null;
  phone: string | null;
  email: string | null;
  teamId: string | null;
}

export interface DuplicateScore {
  score: number;
  reasons: string[];
}

/** Score at or above which a pair is flagged for review. */
export const DUPLICATE_FLAG_THRESHOLD = 40;

const WEIGHTS = {
  idNumber: 80,
  nameAndBirth: 60,
  name: 30,
  sameTeam: 10,
  surnameAndBirth: 25,
  phone: 20,
  email: 20,
} as const;

function sameDay(a: Date | null, b: Date | null): boolean {
  return Boolean(a && b && a.toISOString().slice(0, 10) === b.toISOString().slice(0, 10));
}

function sameText(a: string | null, b: string | null): boolean {
  return Boolean(a && b && a.trim().toLowerCase() === b.trim().toLowerCase());
}

/**
 * How strongly two participant records look like the same person. A shared phone
 * number or email only counts alongside a similar name, because team managers often
 * enter their own contact details for several players.
 */
export function scoreDuplicate(subject: DuplicateCandidate, other: DuplicateCandidate): DuplicateScore {
  const reasons: string[] = [];
  let score = 0;

  const subjectId = normalizeIdNumber(subject.idNumber);
  if (subjectId && subjectId === normalizeIdNumber(other.idNumber)) {
    score += WEIGHTS.idNumber;
    reasons.push("Same identification number");
  }

  const sameName = subject.normalizedName.length > 0 && subject.normalizedName === other.normalizedName;
  const sameSurname = normalizePersonName(subject.lastName) === normalizePersonName(other.lastName);
  const sameBirth = sameDay(subject.dateOfBirth, other.dateOfBirth);

  if (sameName) {
    score += sameBirth ? WEIGHTS.nameAndBirth : WEIGHTS.name;
    reasons.push(sameBirth ? "Same name and date of birth" : "Same name");
    if (subject.teamId && subject.teamId === other.teamId) {
      score += WEIGHTS.sameTeam;
      reasons.push("Same team");
    }
  } else if (sameSurname && sameBirth) {
    score += WEIGHTS.surnameAndBirth;
    reasons.push("Same surname and date of birth");
  }

  if (sameName || sameSurname) {
    if (sameText(subject.phone, other.phone)) {
      score += WEIGHTS.phone;
      reasons.push("Same phone number");
    }
    if (sameText(subject.email, other.email)) {
      score += WEIGHTS.email;
      reasons.push("Same email address");
    }
  }

  return { score: Math.min(score, 100), reasons };
}

export function isLikelyDuplicate(result: DuplicateScore): boolean {
  return result.score >= DUPLICATE_FLAG_THRESHOLD;
}
