import "server-only";
import { after } from "next/server";
import { db } from "@/lib/db";
import { AppError } from "@/lib/actions";
import { writeAudit } from "@/lib/audit";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { RESET_TOKEN_TTL_MINUTES, generateResetToken, hashResetToken, resetTokenExpiry } from "@/lib/auth/tokens";
import { sendEmail } from "@/lib/email/mailer";
import { passwordChangedEmail, passwordResetEmail } from "@/lib/email/templates";
import { appUrl } from "@/lib/env";
import { notifyUser } from "@/lib/notifications/notify";
import { getSiteBranding } from "@/lib/tournament";

const DAY_MS = 24 * 60 * 60 * 1000;

interface AccountContact {
  id: string;
  name: string;
  email: string;
}

/** In-app notice plus an email alert, sent after the response so it never delays the user. */
function scheduleChangedAlert(user: AccountContact): void {
  after(async () => {
    try {
      const branding = await getSiteBranding();
      await notifyUser({
        userId: user.id,
        type: "SYSTEM",
        title: "Your password was changed",
        body: "Your password was changed and your other devices were signed out. If this was not you, contact the organisers immediately.",
        link: "/portal/profile",
      });
      await sendEmail(
        user.email,
        passwordChangedEmail({ siteName: branding.name, name: user.name, supportUrl: `${appUrl()}/contact` }),
      );
    } catch (error) {
      console.error("[account] password change alert failed", error instanceof Error ? error.message : error);
    }
  });
}

async function issueResetLink(email: string, ipHash: string | null): Promise<void> {
  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, isActive: true, deletedAt: true },
  });
  if (!user || !user.isActive || user.deletedAt) return;

  const { token, tokenHash } = generateResetToken();
  await db.$transaction([
    db.passwordResetToken.deleteMany({ where: { userId: user.id, expiresAt: { lte: new Date() } } }),
    db.passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt: resetTokenExpiry() } }),
  ]);
  await writeAudit({
    actorId: user.id,
    action: "auth.password_reset_requested",
    entityType: "User",
    entityId: user.id,
    summary: "Password reset link requested",
    ipHash,
  });

  const branding = await getSiteBranding();
  const url = `${appUrl()}/portal/reset-password?token=${token}`;
  await sendEmail(
    user.email,
    passwordResetEmail({ siteName: branding.name, name: user.name, url, minutes: RESET_TOKEN_TTL_MINUTES }),
  );
  await db.passwordResetToken.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - DAY_MS) } } });
}

/**
 * Emails a one-time reset link to an active account, and does nothing for unknown or
 * disabled addresses. The work runs after the response, so neither the reply nor its
 * timing shows whether the address has an account: callers always show one message.
 *
 * Earlier links stay valid until used or expired, so a request made by someone else
 * cannot cancel a link the owner already has. A reset or password change removes them.
 */
export function requestPasswordReset(email: string, ipHash: string | null): void {
  after(async () => {
    try {
      await issueResetLink(email, ipHash);
    } catch (error) {
      console.error("[account] password reset request failed", error instanceof Error ? error.message : error);
    }
  });
}

/** Whether a reset link can still be used (shown before asking for a new password). */
export async function isResetTokenUsable(token: string): Promise<boolean> {
  const record = await db.passwordResetToken.findUnique({
    where: { tokenHash: hashResetToken(token) },
    select: { usedAt: true, expiresAt: true, user: { select: { isActive: true, deletedAt: true } } },
  });
  return Boolean(
    record && !record.usedAt && record.expiresAt > new Date() && record.user.isActive && !record.user.deletedAt,
  );
}

/** Whether an account holds a temporary password that must be replaced before anything else. */
export async function isPasswordChangePending(email: string): Promise<boolean> {
  const user = await db.user.findUnique({ where: { email }, select: { mustChangePassword: true } });
  return user?.mustChangePassword === true;
}

/**
 * Sets a new password from a reset link. The token is claimed atomically so it
 * works once; every existing session is signed out.
 */
export async function resetPasswordWithToken(
  token: string,
  newPassword: string,
  ipHash: string | null,
): Promise<"RESET" | "INVALID"> {
  const record = await db.passwordResetToken.findUnique({
    where: { tokenHash: hashResetToken(token) },
    select: {
      id: true,
      usedAt: true,
      expiresAt: true,
      user: { select: { id: true, name: true, email: true, isActive: true, deletedAt: true } },
    },
  });
  if (!record || record.usedAt || record.expiresAt <= new Date() || !record.user.isActive || record.user.deletedAt) {
    return "INVALID";
  }

  const passwordHash = await hashPassword(newPassword);
  const user = record.user;
  const claimed = await db.$transaction(async (tx) => {
    const claim = await tx.passwordResetToken.updateMany({
      where: { id: record.id, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (claim.count === 0) return false;
    await tx.user.update({
      where: { id: user.id },
      data: { passwordHash, mustChangePassword: false, sessionVersion: { increment: 1 } },
    });
    await tx.passwordResetToken.deleteMany({ where: { userId: user.id, id: { not: record.id } } });
    await writeAudit(
      { actorId: user.id, action: "auth.password_reset", entityType: "User", entityId: user.id, summary: "Password reset with emailed link", ipHash },
      tx,
    );
    return true;
  });
  if (!claimed) return "INVALID";

  scheduleChangedAlert(user);
  return "RESET";
}

/**
 * Changes the password of a signed-in user after checking the current one, and
 * signs out every session (the caller signs the current device back in).
 */
export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  ipHash: string | null,
): Promise<{ email: string }> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, passwordHash: true, isActive: true, deletedAt: true },
  });
  if (!user || !user.isActive || user.deletedAt) {
    throw new AppError("Your session has expired. Please sign in again.", "UNAUTHENTICATED");
  }
  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    await writeAudit({
      actorId: user.id,
      action: "auth.password_change_failed",
      entityType: "User",
      entityId: user.id,
      summary: "Password change rejected: current password incorrect",
      ipHash,
    });
    throw new AppError("Your current password is incorrect.");
  }

  const passwordHash = await hashPassword(newPassword);
  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { passwordHash, mustChangePassword: false, sessionVersion: { increment: 1 } },
    });
    await tx.passwordResetToken.deleteMany({ where: { userId: user.id } });
    await writeAudit(
      { actorId: user.id, action: "auth.password_changed", entityType: "User", entityId: user.id, summary: "Password changed", ipHash },
      tx,
    );
  });

  scheduleChangedAlert(user);
  return { email: user.email };
}
