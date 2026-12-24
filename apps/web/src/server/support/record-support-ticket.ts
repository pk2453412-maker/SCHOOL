import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@arclivo/database/client";
import { calculateSlaDeadline, defaultSlaTargets, sanitizeSupportText, type ticketCreateInputSchema } from "@arclivo/support";
import type { z } from "zod";

export async function recordSupportTicket(tx: Prisma.TransactionClient, context: {
  schoolId: string; actorId: string; ticketNumber: string; idempotencyKey: string; source: "SCHOOL_PORTAL" | "PLATFORM";
}, input: z.infer<typeof ticketCreateInputSchema>) {
  const now = new Date();
  const policy = await tx.supportSLAPolicy.findFirst({
    where: { priority: input.priority, isActive: true },
    select: { firstResponseMinutes: true, resolutionMinutes: true, businessTimezone: true, key: true },
  });
  const target = policy ?? defaultSlaTargets[input.priority];
  const ticketId = randomUUID();
  const ticket = await tx.supportTicket.create({
    data: {
      id: ticketId,
      schoolId: context.schoolId,
      branchId: input.branchId,
      ticketNumber: context.ticketNumber,
      createdByUserId: context.actorId,
      subject: input.subject,
      description: sanitizeSupportText(input.description),
      categoryId: input.categoryId,
      priority: input.priority,
      status: "NEW",
      source: context.source,
      relatedResourceRef: context.idempotencyKey,
      lastActivityAt: now,
    },
  });
  await tx.ticketMessage.create({
    data: {
      id: randomUUID(),
      ticketId,
      schoolId: context.schoolId,
      authorId: context.actorId,
      authorType: context.source === "PLATFORM" ? "SUPPORT" : "CUSTOMER",
      visibility: "PUBLIC",
      body: sanitizeSupportText(input.description),
    },
  });
  await tx.ticketStatusHistory.create({
    data: {
      id: randomUUID(),
      ticketId,
      schoolId: context.schoolId,
      actorId: context.actorId,
      toStatus: "NEW",
      reason: "Ticket created",
    },
  });
  await tx.ticketSLA.create({
    data: {
      ticketId,
      schoolId: context.schoolId,
      policySnapshot: {
        priority: input.priority,
        firstResponseMinutes: target.firstResponseMinutes,
        resolutionMinutes: target.resolutionMinutes,
        policyKey: policy?.key ?? `DEFAULT_${input.priority}`,
        calendar: policy?.businessTimezone ?? "UTC",
      },
      firstResponseDue: calculateSlaDeadline(now, target.firstResponseMinutes),
      resolutionDue: calculateSlaDeadline(now, target.resolutionMinutes),
    },
  });
  return ticket;
}
