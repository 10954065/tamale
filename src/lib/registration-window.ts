/** Registration window state, derived from the configured opening and closing times. */
export type RegistrationWindow = "NOT_CONFIGURED" | "NOT_OPEN" | "OPEN" | "CLOSED";

export function registrationWindow(
  opensAt: Date | null | undefined,
  closesAt: Date | null | undefined,
  now: Date,
): RegistrationWindow {
  if (!opensAt && !closesAt) return "NOT_CONFIGURED";
  if (opensAt && now < opensAt) return "NOT_OPEN";
  if (closesAt && now > closesAt) return "CLOSED";
  return "OPEN";
}

/** One-sentence explanation of the registration window for public pages. */
export function registrationWindowMessage(
  state: RegistrationWindow,
  opensAt: Date | null | undefined,
  closesAt: Date | null | undefined,
  formatDay: (value: Date) => string,
): string {
  if (state === "OPEN") return closesAt ? `Entries close on ${formatDay(closesAt)}.` : "Entries are being accepted now.";
  if (state === "NOT_OPEN") return opensAt ? `Entries open on ${formatDay(opensAt)}.` : "Entries open soon.";
  if (state === "CLOSED") return "New entries are no longer accepted. Registered participants can still sign in to follow their application.";
  return "The organisers will announce the registration dates soon.";
}
