import "server-only";
import type { NotificationType } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/env";
import { sendEmail } from "@/lib/email/mailer";
import { notificationEmail } from "@/lib/email/templates";
import { safeCallbackPath } from "@/lib/safe-redirect";
import { getSiteBranding } from "@/lib/tournament";

export interface NotifyInput {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  /** Same-site path opened from the notification, e.g. "/portal/registrations". */
  link?: string;
  /** Also send the notification by email (when email is configured). */
  email?: boolean;
}

/**
 * Records an in-app notification and optionally emails it. Email failures are
 * recorded on the notification rather than thrown, so a mail outage never blocks
 * the action that triggered the notification.
 */
export async function notifyUser(input: NotifyInput): Promise<void> {
  const link = input.link ? safeCallbackPath(input.link, "/portal/notifications") : null;
  const notification = await db.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title.slice(0, 200),
      body: input.body.slice(0, 2000),
      link,
      emailStatus: input.email ? "PENDING" : "NOT_REQUIRED",
    },
    select: { id: true, user: { select: { email: true, isActive: true, deletedAt: true } } },
  });

  if (!input.email) return;
  if (!notification.user.isActive || notification.user.deletedAt) {
    await db.notification.update({ where: { id: notification.id }, data: { emailStatus: "NOT_REQUIRED" } });
    return;
  }

  const branding = await getSiteBranding();
  const outcome = await sendEmail(
    notification.user.email,
    notificationEmail({
      siteName: branding.name,
      title: input.title,
      body: input.body,
      url: link ? `${appUrl()}${link}` : undefined,
    }),
  );
  await db.notification.update({
    where: { id: notification.id },
    data: {
      emailStatus: outcome === "SENT" ? "SENT" : outcome === "FAILED" ? "FAILED" : "NOT_REQUIRED",
      emailError: outcome === "FAILED" ? "Email delivery failed" : null,
    },
  });
}
