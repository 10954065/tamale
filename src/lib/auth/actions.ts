"use server";

import { signOut } from "@/lib/auth/auth";
import { getCurrentUser, invalidateUserSessions } from "@/lib/auth/session";
import { writeAudit } from "@/lib/audit";
import { clientIpHash } from "@/lib/request";

/**
 * Signs out and invalidates the session server-side, so a copied session cookie
 * stops working immediately (this also signs the user out on other devices).
 */
export async function signOutAction(): Promise<void> {
  const user = await getCurrentUser();
  if (user) {
    await invalidateUserSessions(user.id);
    await writeAudit({
      actorId: user.id,
      action: "auth.logout",
      entityType: "User",
      entityId: user.id,
      summary: "Signed out",
      ipHash: await clientIpHash(),
    });
  }
  await signOut({ redirectTo: "/" });
}
