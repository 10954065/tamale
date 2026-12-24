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
