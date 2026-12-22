import "server-only";
import type { Prisma } from "@arclivo/database/client";

type Audience = "administrators" | "guardian" | "staff";

export async function queueHostelInAppNotice(
  tx: Prisma.TransactionClient,
  input: {
    schoolId: string;
    branchId: string | null;
    entityId: string;
    event: string;
    audience: Audience;
    userIds?: string[];
    urgent?: boolean;
  },
) {
  const now = new Date();
  const administrators =
    input.audience === "administrators"
      ? await tx.schoolRoleAssignment.findMany({
          where: {
            schoolId: input.schoolId,
            status: "ACTIVE",
            startsAt: { lte: now },
            AND: [
              { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
              { OR: [{ branchId: input.branchId }, { branchId: null }] },
            ],
            role: { key: { in: ["SCHOOL_OWNER", "SCHOOL_ADMIN", "BRANCH_ADMIN"] } },
          },
          select: { membership: { select: { userId: true } } },
        })
      : [];
  const recipientIds = [
    ...new Set([
      ...administrators.map((assignment) => assignment.membership.userId),
      ...(input.userIds ?? []),
    ]),
  ];
  if (!recipientIds.length) return 0;
  const muted = await tx.notificationPreference.findMany({
    where: { schoolId: input.schoolId, userId: { in: recipientIds }, inAppEnabled: false },
    select: { userId: true },
  });
  const recipients = recipientIds.filter(
    (id) => !muted.some((preference) => preference.userId === id),
  );
  if (!recipients.length) return 0;
  const result = await tx.schoolNotification.createMany({
    data: recipients.map((recipientUserId) => ({
      schoolId: input.schoolId,
      branchId: input.branchId,
      recipientUserId,
      category: "hostel",
      severity: input.urgent ? "CRITICAL" : "INFO",
      title: input.urgent ? "Urgent hostel update" : "Hostel workspace update",
      body: "Sign in to your school workspace to review the update.",
      actionHref: input.audience === "guardian" ? "/portal/parent/hostel" : "/portal/hostel",
      entityType: "HostelWorkspace",
      entityId: input.entityId,
      dedupeKey: `hostel:${input.event}:${input.entityId}`,
    })),
    skipDuplicates: true,
  });
  return result.count;
}
