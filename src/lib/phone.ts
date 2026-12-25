const GHANA_COUNTRY_CODE = "233";
/** Ghana national significant numbers are nine digits after the trunk prefix 0. */
const GHANA_LOCAL = /^0(\d{9})$/;
const GHANA_INTERNATIONAL = /^\+?233(\d{9})$/;
/** E.164: a leading +, a non-zero first digit and 8–15 digits in total. */
const E164 = /^\+[1-9]\d{7,14}$/;

/**
 * Normalises a phone number to E.164 (e.g. "024 123 4567" → "+233241234567").
 * Ghanaian local numbers are assumed when no country code is given; other
 * countries must be entered with a leading "+". Returns null when invalid.
 */
export function normalizePhone(value: string): string | null {
  const compact = value.trim().replace(/[\s().-]/g, "").replace(/^00/, "+");
  if (compact.length === 0) return null;

  const local = GHANA_LOCAL.exec(compact);
  if (local) return `+${GHANA_COUNTRY_CODE}${local[1]}`;

  const ghana = GHANA_INTERNATIONAL.exec(compact);
  if (ghana) return `+${GHANA_COUNTRY_CODE}${ghana[1]}`;

  return E164.test(compact) ? compact : null;
}

/** Shows a stored E.164 Ghanaian number in the familiar local form ("024 123 4567"). */
export function formatPhone(value: string | null | undefined): string {
  if (!value) return "";
  const ghana = GHANA_INTERNATIONAL.exec(value);
  if (!ghana) return value;
  const digits = `0${ghana[1]}`;
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
}
