import "server-only";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { requireQaPermission, QaControlCenterError, withQaPlatformTransaction } from "./qa-access";
import { defaultQaNotificationPreferences, readQaNotificationPreferences, QA_NOTIFICATION_CATEGORIES } from "./notifications";

export async function listQaNotifications(actor: VerifiedPlatformActor) {
  await requireQaPermission(actor, "view");
  return withQaPlatformTransaction(actor, async (transaction) => {
    const [items, unreadCount, preferences] = await Promise.all([
      transaction.qaNotification.findMany({ where: { targetUserId: actor.userId }, orderBy: { createdAt: "desc" }, take: 50, select: { id: true, eventKey: true, runId: true, category: true, severity: true, title: true, message: true, readAt: true, createdAt: true } }),
      transaction.qaNotification.count({ where: { targetUserId: actor.userId, readAt: null } }),
      readQaNotificationPreferences(transaction, actor.userId),
    ]);
    return { items, unreadCount, preferences };
  });
}

export async function markQaNotificationRead(actor: VerifiedPlatformActor, notificationId: string) {
  await requireQaPermission(actor, "manage");
  return withQaPlatformTransaction(actor, async (transaction) => {
    const updated = await transaction.qaNotification.updateMany({ where: { id: notificationId, targetUserId: actor.userId, readAt: null }, data: { readAt: new Date() } });
    if (updated.count === 0) {
      const exists = await transaction.qaNotification.findFirst({ where: { id: notificationId, targetUserId: actor.userId }, select: { id: true } });
      if (!exists) throw new QaControlCenterError("The requested QA notification does not exist.", 404, "NOTIFICATION_NOT_FOUND");
    }
    return { read: true, notificationId };
  });
}

export async function updateQaNotificationPreferences(actor: VerifiedPlatformActor, changes: Partial<Record<(typeof QA_NOTIFICATION_CATEGORIES)[number], boolean>>) {
  await requireQaPermission(actor, "manage");
  return withQaPlatformTransaction(actor, async (transaction) => {
    const current = await readQaNotificationPreferences(transaction, actor.userId);
    const preferences = { ...defaultQaNotificationPreferences, ...current, ...changes };
    await transaction.qaControlConfig.upsert({
      where: { key: `qa.notify:${actor.userId}` },
      create: { key: `qa.notify:${actor.userId}`, value: preferences, description: "Per-user in-app QA notification preferences", updatedBy: actor.userId },
      update: { value: preferences, updatedBy: actor.userId },
    });
    await transaction.auditLog.create({ data: { actorId: actor.userId, action: "QA_NOTIFICATION_PREFERENCES_UPDATED", entityType: "QaControlConfig", entityId: `qa.notify:${actor.userId}`, metadata: preferences } });
    return preferences;
  });
}
