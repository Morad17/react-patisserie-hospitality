import { prisma } from "../../db.js";

export function listNotifications(userId: string) {
  return prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
}

// Returns false if the notification doesn't exist or belongs to someone else.
export async function markAsRead(userId: string, notificationId: string) {
  const result = await prisma.notification.updateMany({
    where: { id: notificationId, userId, readAt: null },
    data: { readAt: new Date() },
  });

  if (result.count > 0) return true;

  const existing = await prisma.notification.findFirst({
    where: { id: notificationId, userId },
  });
  return existing !== null;
}
