import type { Prisma } from "@arclivo/database/client";

export const QA_NOTIFICATION_CATEGORIES = ["RUN_FAILED", "RUN_INTERRUPTED", "REGRESSION", "RECURRING_ISSUE", "RELEASE_BLOCKER", "REPAIR_VERIFIED", "SCHEDULED_COMPLETE", "SCHEDULE_FAILED"] as const;
export type QaNotificationCategory = (typeof QA_NOTIFICATION_CATEGORIES)[number];
export type QaNotificationPreferences = Record<QaNotificationCategory, boolean>;

export const defaultQaNotificationPreferences: QaNotificationPreferences = {
  RUN_FAILED: true,
  RUN_INTERRUPTED: true,
  REGRESSION: true,
  RECURRING_ISSUE: true,
  RELEASE_BLOCKER: true,
  REPAIR_VERIFIED: true,
  SCHEDULED_COMPLETE: true,
  SCHEDULE_FAILED: true,
};

export async function readQaNotificationPreferences(transaction: Prisma.TransactionClient, userId: string): Promise<QaNotificationPreferences> {
  const row = await transaction.qaControlConfig.findUnique({ where: { key: `qa.notify:${userId}` }, select: { value: true } });
  const value = row?.value && typeof row.value === "object" && !Array.isArray(row.value) ? row.value as Record<string, unknown> : {};
  return Object.fromEntries(QA_NOTIFICATION_CATEGORIES.map((category) => [category, typeof value[category] === "boolean" ? value[category] : defaultQaNotificationPreferences[category]])) as QaNotificationPreferences;
}

export async function writeQaNotification(transaction: Prisma.TransactionClient, input: {
  eventKey: string;
  targetUserId: string;
  runId?: string | null;
  category: QaNotificationCategory;
  severity: "INFO" | "WARNING" | "ERROR" | "CRITICAL";
  title: string;
  message: string;
}) {
  const preferences = await readQaNotificationPreferences(transaction, input.targetUserId);
  if (!preferences[input.category]) return null;
  return transaction.qaNotification.upsert({
    where: { eventKey: input.eventKey.slice(0, 180) },
    create: { ...input, eventKey: input.eventKey.slice(0, 180), runId: input.runId ?? null, title: input.title.slice(0, 200), message: input.message.slice(0, 1_000) },
    update: {},
    select: { id: true, eventKey: true, category: true, severity: true, title: true, message: true, readAt: true, createdAt: true, runId: true },
  });
}
