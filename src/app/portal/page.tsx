import { redirect } from "next/navigation";
import { canAccessAdmin, requireUser } from "@/lib/auth/session";

/** Reads the session at request time, then redirects: there is nothing to prerender. */
export const instant = false;

/**
 * Landing route after sign-in: staff go to the control centre, everyone else to
 * their portal dashboard (requireUser sends temporary passwords to be changed first).
 */
export default async function PortalHomePage() {
  const user = await requireUser("/portal");
  redirect(canAccessAdmin(user) ? "/admin" : "/portal/dashboard");
}
