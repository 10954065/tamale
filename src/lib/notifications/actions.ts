"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { actionUser } from "@/lib/auth/session";
import { markAllNotificationsRead, markNotificationRead } from "@/services/portal/notifications";

const notificationId = z.string().trim().min(1).max(64);

/** Marks one of the signed-in user's notifications as read. Ids of other users' notifications have no effect. */
export async function markNotificationReadAction(formData: FormData): Promise<void> {
  const user = await actionUser();
  const parsed = notificationId.safeParse(formData.get("id"));
  if (!parsed.success) return;
  await markNotificationRead(user.id, parsed.data);
  refresh();
}

export async function markAllNotificationsReadAction(): Promise<void> {
  const user = await actionUser();
  await markAllNotificationsRead(user.id);
  refresh();
}
