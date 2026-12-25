import "server-only";
import { after } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { hashPassword } from "@/lib/auth/password";
import type { ProfileInput, SignupInput } from "@/lib/auth/schemas";
import { notifyUser } from "@/lib/notifications/notify";

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/**
 * Creates a participant account (no roles: access to a team or registration is
 * granted later by ownership). Returns "EMAIL_TAKEN" when the address is in use,
 * including when a concurrent request registered it first.
 */
export async function createAccount(
  input: SignupInput,
  ipHash: string | null,
): Promise<{ ok: true; userId: string } | { ok: false; reason: "EMAIL_TAKEN" }> {
  const existing = await db.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (existing) return { ok: false, reason: "EMAIL_TAKEN" };

  const passwordHash = await hashPassword(input.password);
  let userId: string;
  try {
    const user = await db.user.create({
      data: { email: input.email, name: input.name, phone: input.phone, passwordHash },
      select: { id: true },
    });
    userId = user.id;
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, reason: "EMAIL_TAKEN" };
    throw error;
  }

  await writeAudit({ actorId: userId, action: "auth.signup", entityType: "User", entityId: userId, summary: "Account created", ipHash });
  after(async () => {
    try {
      await notifyUser({
        userId,
        type: "SYSTEM",
        title: "Welcome to the participant portal",
        body: "Your account is ready. You can now register a team or yourself, upload documents and follow your application from the portal.",
        link: "/register",
        email: true,
      });
    } catch (error) {
      console.error("[account] welcome notification failed", error instanceof Error ? error.message : error);
    }
  });
  return { ok: true, userId };
}

/** Updates the signed-in user's own name and phone number. */
export async function updateProfile(userId: string, input: ProfileInput, ipHash: string | null): Promise<void> {
  await db.$transaction(async (tx) => {
    const before = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, phone: true } });
    await tx.user.update({ where: { id: userId }, data: { name: input.name, phone: input.phone } });
    await writeAudit(
      {
        actorId: userId,
        action: "account.profile_updated",
        entityType: "User",
        entityId: userId,
        summary: "Updated own profile",
        before,
        after: input,
        ipHash,
      },
      tx,
    );
  });
}
