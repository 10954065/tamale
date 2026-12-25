import "server-only";
import type { NotificationType } from "@/generated/prisma/enums";
import { db } from "@/lib/db";

export const NOTIFICATIONS_PAGE_SIZE = 20;

export interface PortalNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string | null;
  readAt: Date | null;
  createdAt: Date;
}

const NOTIFICATION_SELECT = {
  id: true,
  type: true,
  title: true,
  body: true,
  link: true,
  readAt: true,
  createdAt: true,
} as const;

export async function countUnreadNotifications(userId: string): Promise<number> {
  return db.notification.count({ where: { userId, readAt: null } });
}

export async function listLatestNotifications(userId: string, take: number): Promise<PortalNotification[]> {
  return db.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take,
    select: NOTIFICATION_SELECT,
  });
}

export async function listNotificationsPage(
  userId: string,
  page: number,
): Promise<{ items: PortalNotification[]; total: number; unread: number; page: number; pageCount: number }> {
  const [total, unread] = await Promise.all([
    db.notification.count({ where: { userId } }),
    countUnreadNotifications(userId),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / NOTIFICATIONS_PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pageCount);
  const items = await db.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    skip: (current - 1) * NOTIFICATIONS_PAGE_SIZE,
    take: NOTIFICATIONS_PAGE_SIZE,
    select: NOTIFICATION_SELECT,
  });
  return { items, total, unread, page: current, pageCount };
}

/** Marks one of the user's own notifications as read (other users' ids are ignored). */
export async function markNotificationRead(userId: string, notificationId: string): Promise<void> {
  await db.notification.updateMany({ where: { id: notificationId, userId, readAt: null }, data: { readAt: new Date() } });
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  await db.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
}
