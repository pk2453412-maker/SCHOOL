import "server-only";
import { writeSchoolFiles } from "@/server/school/storage-quota";
import { recordSupportTicket } from "@/server/support/record-support-ticket";
import { nextPlatformNumber } from "@arclivo/database/numbering";
import { randomUUID, createHash } from "node:crypto";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import {
  authorizePlatformPermissionInTransaction,
  type VerifiedPlatformActor,
} from "@arclivo/permissions/server";
import {
  assertTicketTransition,
  defaultSlaTargets,
  sanitizeSupportText,
  ticketInternalNoteSchema,
  ticketReplyInputSchema,
  ticketCreateInputSchema,
  ticketAssignmentSchema,
  knowledgeArticleInputSchema,
  isAllowedSupportAttachmentMimeType,
  hasValidSupportAttachmentSignature,
} from "@arclivo/support";
import { z } from "zod";
import { readFile } from "node:fs/promises";
import {
  assertUploadSize,
  ensureStorageDirectory,
  getStorageRoot,
  resolveSafeStoragePath,
  sanitizeFilename,
} from "@arclivo/storage";

export class PlatformSupportError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "PlatformSupportError";
  }
}

function platformTransaction<Result>(
  actor: VerifiedPlatformActor,
  operation: (tx: Prisma.TransactionClient) => Promise<Result>,
) {
  if (!actor.platformMembershipId)
    throw new PlatformSupportError("A verified platform context is required.", 403, "FORBIDDEN");
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId },
    operation,
  );
}

async function requirePermission(
  tx: Prisma.TransactionClient,
  actor: VerifiedPlatformActor,
  permission: string,
) {
  const decision = await authorizePlatformPermissionInTransaction(tx, { actor, permission });
  if (!decision.allowed || decision.scope !== "PLATFORM")
    throw new PlatformSupportError("This support action is not authorized.", 403, "FORBIDDEN");
}

const companyTicketInput = ticketCreateInputSchema.omit({ branchId: true, relatedResourceRef: true }).extend({ schoolId: z.uuid() }).strict();

export function getCompanyTicketCategories(actor: VerifiedPlatformActor) {
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.support.create");
    return tx.supportTicketCategory.findMany({
      where: { isActive: true, isPlanned: false }, select: { id: true, name: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
  });
}

export async function createCompanySupportTicket(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = companyTicketInput.safeParse(input);
  if (!parsed.success) throw new PlatformSupportError("The support ticket is invalid.", 400, "INVALID_INPUT");
  const { schoolId, ...fields } = parsed.data;
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.support.create");
    const lock = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM schools WHERE id = ${schoolId}::uuid AND status <> 'ARCHIVED' FOR UPDATE`;
    if (!lock.length) throw new PlatformSupportError("The selected school is unavailable.", 404, "NOT_FOUND");
    const idempotencyKey = createHash("sha256").update("company:" + actor.userId + ":" + fields.idempotencyKey).digest("hex");
    const existing = await tx.supportTicket.findFirst({
      where: { schoolId, source: "PLATFORM", createdByUserId: actor.userId, relatedResourceRef: idempotencyKey },
      select: { id: true },
    });
    if (existing) return existing;
    const category = await tx.supportTicketCategory.findFirst({
      where: { id: fields.categoryId, isActive: true, isPlanned: false }, select: { id: true },
    });
    if (!category) throw new PlatformSupportError("The selected support category is unavailable.", 400, "INVALID_CATEGORY");
    const ticketNumber = await nextPlatformNumber(tx, { seriesKey: "COMPANY_SUPPORT_TICKET", prefix: "PTK-", padding: 6 });
    const ticket = await recordSupportTicket(tx, { schoolId, actorId: actor.userId, ticketNumber, idempotencyKey, source: "PLATFORM" }, fields);
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "support.ticket.created", entityType: "SupportTicket", entityId: ticket.id,
      metadata: { schoolId, ticketNumber, categoryId: category.id, priority: fields.priority },
    });
    return { id: ticket.id };
  });
}

export async function listPlatformSupportTickets(
  actor: VerifiedPlatformActor,
  input: unknown = {},
) {
  const parsed = z
    .object({
      page: z.coerce.number().int().min(0).max(10_000).default(0),
      pageSize: z.coerce.number().int().min(1).max(50).default(20),
      search: z.string().trim().max(120).optional(),
      source: z.enum(["SCHOOL_PORTAL", "PLATFORM", "EMAIL", "PHONE", "API", "SYSTEM"]).optional(),
      priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT", "CRITICAL"]).optional(),
      categoryKey: z.string().trim().min(1).max(80).optional(),
      status: z
        .enum([
          "NEW",
          "OPEN",
          "IN_PROGRESS",
          "WAITING_FOR_CUSTOMER",
          "WAITING_FOR_INTERNAL_TEAM",
          "ESCALATED",
          "RESOLVED",
          "CLOSED",
          "REOPENED",
          "CANCELLED",
        ])
        .optional(),
    })
    .strict()
    .safeParse(input);
  if (!parsed.success)
    throw new PlatformSupportError("The support inbox filters are invalid.", 400, "INVALID_INPUT");
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.support.view");
    const where: Prisma.SupportTicketWhereInput = {
      ...(parsed.data.status ? { status: parsed.data.status } : {}),
      ...(parsed.data.source ? { source: parsed.data.source } : {}),
      ...(parsed.data.priority ? { priority: parsed.data.priority } : {}),
      ...(parsed.data.categoryKey ? { category: { is: { key: parsed.data.categoryKey } } } : {}),
      ...(parsed.data.search ? {
        OR: [
          { ticketNumber: { contains: parsed.data.search, mode: "insensitive" as const } },
          { subject: { contains: parsed.data.search, mode: "insensitive" as const } },
          { school: { is: { name: { contains: parsed.data.search, mode: "insensitive" as const } } } },
          { school: { is: { schoolCode: { contains: parsed.data.search, mode: "insensitive" as const } } } },
          { messages: { some: { visibility: "PUBLIC", body: { contains: parsed.data.search, mode: "insensitive" } } } },
        ],
      } : {}),
    };
    const [total, items] = await Promise.all([
      tx.supportTicket.count({ where }),
      tx.supportTicket.findMany({
        where,
        orderBy: [{ lastActivityAt: "desc" }, { id: "desc" }],
        skip: parsed.data.page * parsed.data.pageSize,
        take: parsed.data.pageSize,
        include: {
          school: { select: { id: true, name: true, schoolCode: true } },
          category: true,
          sla: true,
          messages: {
            where: { visibility: "PUBLIC" },
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { body: true, createdAt: true, authorType: true },
          },
        },
      }),
    ]);
    return { items, total, page: parsed.data.page, pageSize: parsed.data.pageSize };
  });
}

export async function getPlatformSupportTicket(actor: VerifiedPlatformActor, ticketId: string) {
  if (!z.uuid().safeParse(ticketId).success)
    throw new PlatformSupportError("Invalid ticket identifier.", 400, "INVALID_INPUT");
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.support.view");
    const ticket = await tx.supportTicket.findUnique({
      where: { id: ticketId },
      include: {
        school: { select: { id: true, name: true, schoolCode: true } },
        category: true,
        sla: true,
        attachments: { where: { visibility: "PUBLIC" }, orderBy: { createdAt: "asc" } },
        assignments: { where: { active: true }, orderBy: { assignedAt: "desc" } },
        statusHistory: { orderBy: { createdAt: "desc" }, take: 50 },
        messages: {
          where: { visibility: "PUBLIC" },
          orderBy: { createdAt: "asc" },
          include: { attachments: { where: { visibility: "PUBLIC" } } },
        },
        internalNotes: { orderBy: { createdAt: "asc" }, take: 100 },
      },
    });
    if (!ticket) throw new PlatformSupportError("Ticket not found.", 404, "NOT_FOUND");
    return ticket;
  });
}

export async function replyPlatformSupportTicket(
  actor: VerifiedPlatformActor,
  ticketId: string,
  input: unknown,
  reviewedSchoolVersion?: string,
) {
  if (!z.uuid().safeParse(ticketId).success)
    throw new PlatformSupportError("Invalid ticket identifier.", 400, "INVALID_INPUT");
  const parsed = ticketReplyInputSchema.safeParse(input);
  if (!parsed.success)
    throw new PlatformSupportError("The support reply is invalid.", 400, "INVALID_INPUT");
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.support.reply");
    if (reviewedSchoolVersion) {
      await requirePermission(tx, actor, "platform.support.view");
      await tx.$queryRaw`SELECT id FROM support_tickets WHERE id = ${ticketId}::uuid FOR UPDATE`;
    }
    const ticket = await tx.supportTicket.findUnique({ where: { id: ticketId }, include: { sla: true } });
    if (!ticket) throw new PlatformSupportError("Ticket not found.", 404, "NOT_FOUND");
    if (reviewedSchoolVersion && (ticket.source !== "SCHOOL_PORTAL" || ticket.updatedAt.toISOString() !== reviewedSchoolVersion))
      throw new PlatformSupportError("Review the latest school ticket before replying.", 409, "CONFLICT");
    if (["RESOLVED", "CLOSED", "CANCELLED"].includes(ticket.status))
      throw new PlatformSupportError("Reopen this ticket before sending another reply.", 409, "CONFLICT");
    const nextStatus = ["NEW", "OPEN", "REOPENED", "WAITING_FOR_INTERNAL_TEAM"].includes(ticket.status)
      ? "IN_PROGRESS"
      : ticket.status;
    if (nextStatus !== ticket.status) {
      try { assertTicketTransition(ticket.status, nextStatus); }
      catch { throw new PlatformSupportError("This ticket cannot move to the next status.", 409, "CONFLICT"); }
    }
    const now = new Date();
    await tx.ticketMessage.create({
      data: {
        id: randomUUID(),
        ticketId,
        schoolId: ticket.schoolId,
        authorId: actor.userId,
        authorType: "SUPPORT",
        visibility: "PUBLIC",
        body: sanitizeSupportText(parsed.data.body),
      },
    });
    await tx.supportTicket.update({
      where: { id: ticket.id },
      data: {
        status: nextStatus,
        firstResponseAt: ticket.firstResponseAt ?? now,
        lastActivityAt: now,
      },
    });
    if (!ticket.firstResponseAt && ticket.sla) {
      await tx.ticketSLA.update({
        where: { ticketId },
        data: { firstResponseAt: now, firstResponseBreached: now > ticket.sla.firstResponseDue },
      });
    }
    if (nextStatus !== ticket.status) {
      await tx.ticketStatusHistory.create({
        data: {
          id: randomUUID(),
          ticketId,
          schoolId: ticket.schoolId,
          fromStatus: ticket.status,
          toStatus: nextStatus,
          actorId: actor.userId,
          reason: "Support replied",
        },
      });
    }
    await writePlatformAuditEvent(
      tx,
      {
        actorId: actor.userId,
        platformMembershipId: actor.platformMembershipId!,
      },
      {
        action: "support.ticket.reply",
        entityType: "SupportTicket",
        entityId: ticket.id,
        metadata: { source: "SUPPORT" },
      },
    );
    return { replied: true };
  });
}

export async function createPlatformSupportNote(
  actor: VerifiedPlatformActor,
  ticketId: string,
  input: unknown,
) {
  if (!z.uuid().safeParse(ticketId).success)
    throw new PlatformSupportError("Invalid ticket identifier.", 400, "INVALID_INPUT");
  const parsed = ticketInternalNoteSchema.safeParse(input);
  if (!parsed.success)
    throw new PlatformSupportError("The internal note is invalid.", 400, "INVALID_INPUT");
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.support.internal_note");
    const ticket = await tx.supportTicket.findUnique({ where: { id: ticketId } });
    if (!ticket) throw new PlatformSupportError("Ticket not found.", 404, "NOT_FOUND");
    const note = await tx.ticketInternalNote.create({
      data: {
        id: randomUUID(),
        ticketId,
        schoolId: ticket.schoolId,
        authorPlatformMembershipId: actor.platformMembershipId!,
        body: sanitizeSupportText(parsed.data.body),
      },
    });
    await writePlatformAuditEvent(
      tx,
      {
        actorId: actor.userId,
        platformMembershipId: actor.platformMembershipId!,
      },
      {
        action: "support.ticket.internal_note.created",
        entityType: "TicketInternalNote",
        entityId: note.id,
        metadata: { ticketId },
      },
    );
    return note;
  });
}

export async function resolvePlatformSupportTicket(
  actor: VerifiedPlatformActor,
  ticketId: string,
  input: unknown,
) {
  if (!z.uuid().safeParse(ticketId).success)
    throw new PlatformSupportError("Invalid ticket identifier.", 400, "INVALID_INPUT");
  const parsed = z
    .object({ reason: z.string().trim().min(1).max(500) })
    .strict()
    .safeParse(input);
  if (!parsed.success)
    throw new PlatformSupportError("A resolution reason is required.", 400, "INVALID_INPUT");
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.support.resolve");
    const ticket = await tx.supportTicket.findUnique({
      where: { id: ticketId },
      include: { sla: true },
    });
    if (!ticket) throw new PlatformSupportError("Ticket not found.", 404, "NOT_FOUND");
    try {
      assertTicketTransition(ticket.status, "RESOLVED");
    } catch {
      throw new PlatformSupportError("This ticket cannot be resolved.", 409, "CONFLICT");
    }
    const now = new Date();
    await tx.supportTicket.update({
      where: { id: ticket.id },
      data: { status: "RESOLVED", resolutionAt: now, lastActivityAt: now },
    });
    await tx.ticketStatusHistory.create({
      data: {
        id: randomUUID(),
        ticketId,
        schoolId: ticket.schoolId,
        fromStatus: ticket.status,
        toStatus: "RESOLVED",
        actorId: actor.userId,
        reason: parsed.data.reason,
      },
    });
    if (ticket.sla) {
      await tx.ticketSLA.update({
        where: { ticketId },
        data: {
          resolutionAt: now,
          resolutionBreached: now.getTime() > ticket.sla.resolutionDue.getTime(),
        },
      });
    }

    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "support.ticket.resolved",
        entityType: "SupportTicket",
        entityId: ticket.id,
        metadata: { reason: parsed.data.reason },
      },
    );
    return { resolved: true };
  });
}

export async function setPlatformSupportTicketStatus(
  actor: VerifiedPlatformActor,
  ticketId: string,
  input: unknown,
) {
  if (!z.uuid().safeParse(ticketId).success)
    throw new PlatformSupportError("Invalid ticket identifier.", 400, "INVALID_INPUT");
  const parsed = z.object({
    nextStatus: z.enum(["OPEN", "IN_PROGRESS", "WAITING_FOR_CUSTOMER", "WAITING_FOR_INTERNAL_TEAM", "ESCALATED", "RESOLVED", "CLOSED", "REOPENED", "CANCELLED"]),
    reason: z.string().trim().min(1).max(500),
  }).strict().safeParse(input);
  if (!parsed.success)
    throw new PlatformSupportError("Choose a valid next status and provide a reason.", 400, "INVALID_INPUT");

  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.support.resolve");
    const ticket = await tx.supportTicket.findUnique({ where: { id: ticketId }, include: { sla: true } });
    if (!ticket) throw new PlatformSupportError("Ticket not found.", 404, "NOT_FOUND");
    try {
      assertTicketTransition(ticket.status, parsed.data.nextStatus);
    } catch {
      throw new PlatformSupportError("This ticket cannot move to the selected status.", 409, "CONFLICT");
    }

    const now = new Date();
    const completed = parsed.data.nextStatus === "RESOLVED" || parsed.data.nextStatus === "CLOSED";
    const reopened = parsed.data.nextStatus === "REOPENED";
    const cancelled = parsed.data.nextStatus === "CANCELLED";
    await tx.supportTicket.update({
      where: { id: ticket.id },
      data: {
        status: parsed.data.nextStatus,
        resolutionAt: reopened ? null : completed ? (ticket.resolutionAt ?? now) : ticket.resolutionAt,
        closedAt: parsed.data.nextStatus === "CLOSED" ? now : reopened ? null : ticket.closedAt,
        cancelledAt: cancelled ? now : reopened ? null : ticket.cancelledAt,
        lastActivityAt: now,
      },
    });
    await tx.ticketStatusHistory.create({
      data: {
        id: randomUUID(),
        ticketId: ticket.id,
        schoolId: ticket.schoolId,
        fromStatus: ticket.status,
        toStatus: parsed.data.nextStatus,
        actorId: actor.userId,
        reason: sanitizeSupportText(parsed.data.reason),
      },
    });
    if (ticket.sla && (completed || reopened || cancelled)) {
      const resolvedAt = ticket.sla.resolutionAt ?? now;
      await tx.ticketSLA.update({
        where: { ticketId },
        data: {
          resolutionAt: reopened || cancelled ? null : resolvedAt,
          resolutionBreached: reopened || cancelled ? false : resolvedAt > ticket.sla.resolutionDue,
        },
      });
    }
    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "support.ticket.status_changed",
        entityType: "SupportTicket",
        entityId: ticket.id,
        metadata: { fromStatus: ticket.status, toStatus: parsed.data.nextStatus },
      },
    );
    return { status: parsed.data.nextStatus };
  });
}

export async function assignPlatformSupportTicket(
  actor: VerifiedPlatformActor,
  ticketId: string,
  input: unknown,
) {
  if (!z.uuid().safeParse(ticketId).success)
    throw new PlatformSupportError("Invalid ticket identifier.", 400, "INVALID_INPUT");
  const parsed = ticketAssignmentSchema.safeParse(input);
  if (!parsed.success)
    throw new PlatformSupportError("The assignment is invalid.", 400, "INVALID_INPUT");
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.support.assign");
    const ticket = await tx.supportTicket.findUnique({ where: { id: ticketId } });
    if (!ticket) throw new PlatformSupportError("Ticket not found.", 404, "NOT_FOUND");
    const membership = await tx.platformMembership.findFirst({
      where: { id: parsed.data.platformMembershipId, status: "ACTIVE" },
      select: { id: true },
    });
    if (!membership)
      throw new PlatformSupportError("The assignee is unavailable.", 409, "INVALID_ASSIGNEE");
    if (parsed.data.teamId) {
      const team = await tx.supportTeam.findFirst({
        where: { id: parsed.data.teamId, isActive: true },
        select: { id: true },
      });
      if (!team)
        throw new PlatformSupportError("The support team is unavailable.", 409, "INVALID_TEAM");
    }
    await tx.ticketAssignment.updateMany({
      where: { ticketId, schoolId: ticket.schoolId, active: true },
      data: { active: false, releasedAt: new Date() },
    });
    const assignment = await tx.ticketAssignment.create({
      data: {
        id: randomUUID(),
        ticketId,
        schoolId: ticket.schoolId,
        platformMembershipId: membership.id,
        teamId: parsed.data.teamId,
        assignedByMembershipId: actor.platformMembershipId!,
        reason: parsed.data.reason,
      },
    });
    await tx.supportTicket.update({
      where: { id: ticket.id },
      data: {
        assignedTeamId: parsed.data.teamId,
        assignedPlatformMembershipId: membership.id,
        lastActivityAt: new Date(),
      },
    });
    await writePlatformAuditEvent(
      tx,
      {
        actorId: actor.userId,
        platformMembershipId: actor.platformMembershipId!,
      },
      {
        action: "support.ticket.assigned",
        entityType: "SupportTicket",
        entityId: ticket.id,
        metadata: { assigneeMembershipId: membership.id, teamId: parsed.data.teamId ?? null },
      },
    );
    return assignment;
  });
}

export async function listPlatformSupportAssignees(actor: VerifiedPlatformActor) {
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.support.assign");
    const [members, teams] = await Promise.all([
      tx.platformMembership.findMany({
        where: { type: { in: ["SUPER_ADMIN", "PLATFORM_ADMIN", "SUPPORT_EXECUTIVE"] }, status: "ACTIVE" },
        orderBy: { user: { displayName: "asc" } },
        select: { id: true, user: { select: { displayName: true, email: true } } },
      }),
      tx.supportTeam.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    ]);
    return {
      members: members.map((member) => ({ id: member.id, label: member.user.displayName || member.user.email || `Platform Admin ${member.id.slice(0, 8)}` })),
      teams,
    };
  });
}

export async function escalatePlatformSupportTicket(
  actor: VerifiedPlatformActor,
  ticketId: string,
  input: unknown,
) {
  if (!z.uuid().safeParse(ticketId).success)
    throw new PlatformSupportError("Invalid ticket identifier.", 400, "INVALID_INPUT");
  const parsed = z
    .object({ reason: z.string().trim().min(3).max(500) })
    .strict()
    .safeParse(input);
  if (!parsed.success)
    throw new PlatformSupportError("An escalation reason is required.", 400, "INVALID_INPUT");
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.support.escalate");
    const ticket = await tx.supportTicket.findUnique({ where: { id: ticketId } });
    if (!ticket) throw new PlatformSupportError("Ticket not found.", 404, "NOT_FOUND");
    try {
      assertTicketTransition(ticket.status, "ESCALATED");
    } catch {
      throw new PlatformSupportError("This ticket cannot be escalated.", 409, "CONFLICT");
    }
    const now = new Date();
    const changed = await tx.supportTicket.updateMany({
      where: { id: ticket.id, status: ticket.status, lastActivityAt: ticket.lastActivityAt },
      data: { status: "ESCALATED", lastActivityAt: now },
    });
    if (!changed.count) throw new PlatformSupportError("Ticket changed. Refresh before escalating.", 409, "CONFLICT");
    await tx.ticketStatusHistory.create({
      data: {
        id: randomUUID(),
        ticketId,
        schoolId: ticket.schoolId,
        fromStatus: ticket.status,
        toStatus: "ESCALATED",
        actorId: actor.userId,
        reason: parsed.data.reason,
      },
    });
    await tx.ticketEscalation.create({
      data: {
        id: randomUUID(),
        ticketId,
        schoolId: ticket.schoolId,
        reason: parsed.data.reason,
        escalatedBy: actor.userId,
      },
    });
    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "support.ticket.escalated",
        entityType: "SupportTicket",
        entityId: ticket.id,
        metadata: { reason: parsed.data.reason },
      },
    );
    return { escalated: true };
  });
}

export async function getSupportAnalytics(actor: VerifiedPlatformActor) {
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.support.view_analytics");
    const [total, open, escalated, resolved, overdue, feedback] = await Promise.all([
      tx.supportTicket.count(),
      tx.supportTicket.count({
        where: {
          status: {
            in: [
              "NEW",
              "OPEN",
              "IN_PROGRESS",
              "WAITING_FOR_CUSTOMER",
              "WAITING_FOR_INTERNAL_TEAM",
              "REOPENED",
            ],
          },
        },
      }),
      tx.supportTicket.count({ where: { status: "ESCALATED" } }),
      tx.supportTicket.count({ where: { status: "RESOLVED" } }),
      tx.ticketSLA.count({ where: { resolutionBreached: true } }),
      tx.ticketFeedback.aggregate({ _avg: { rating: true }, _count: { _all: true } }),
    ]);
    return {
      totalTickets: total,
      openBacklog: open,
      escalatedTickets: escalated,
      resolvedTickets: resolved,
      overdueTickets: overdue,
      feedbackResponses: feedback._count._all,
      averageSatisfaction: feedback._avg.rating ?? null,
    };
  });
}

export async function getSupportCenterDashboard(actor: VerifiedPlatformActor) {
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.support.view_analytics");
    const now = new Date();
    const terminalStatuses = ["RESOLVED", "CLOSED", "CANCELLED"] as const;
    const [statusGroups, overdueTickets, overdueFirstResponse, overdueResolution, urgentTickets, criticalTickets, satisfaction, categories, responseTimes, attention] = await Promise.all([
      tx.supportTicket.groupBy({ by: ["status"], _count: { _all: true } }),
      tx.supportTicket.count({
        where: {
          status: { notIn: [...terminalStatuses] },
          OR: [
            { sla: { is: { firstResponseAt: null, firstResponseDue: { lt: now } } } },
            { sla: { is: { resolutionAt: null, resolutionDue: { lt: now } } } },
          ],
        },
      }),
      tx.ticketSLA.count({
        where: {
          firstResponseAt: null,
          firstResponseDue: { lt: now },
          ticket: { status: { notIn: [...terminalStatuses] } },
        },
      }),
      tx.ticketSLA.count({
        where: {
          resolutionAt: null,
          resolutionDue: { lt: now },
          ticket: { status: { notIn: [...terminalStatuses] } },
        },
      }),
      tx.supportTicket.count({
        where: { priority: "URGENT", status: { notIn: [...terminalStatuses] } },
      }),
      tx.supportTicket.count({ where: { priority: "CRITICAL", status: { notIn: [...terminalStatuses] } } }),
      tx.ticketFeedback.aggregate({ _avg: { rating: true }, _count: { _all: true } }),
      tx.supportTicket.groupBy({ by: ["categoryId"], _count: { _all: true } }),
      tx.$queryRaw<Array<{ average_first_response_minutes: number | null; average_resolution_minutes: number | null }>>`
        SELECT
          AVG(EXTRACT(EPOCH FROM (first_response_at - created_at)) / 60)::float8 AS average_first_response_minutes,
          AVG(EXTRACT(EPOCH FROM (resolution_at - created_at)) / 60)::float8 AS average_resolution_minutes
        FROM support_tickets
        WHERE first_response_at IS NOT NULL OR resolution_at IS NOT NULL
      `,
      tx.supportTicket.findMany({
        where: {
          status: { notIn: [...terminalStatuses] },
          OR: [{ priority: { in: ["URGENT", "CRITICAL"] } }, { sla: { is: { firstResponseDue: { lt: now }, firstResponseAt: null } } }, { sla: { is: { resolutionDue: { lt: now }, resolutionAt: null } } }],
        },
        orderBy: [{ priority: "desc" }, { lastActivityAt: "asc" }],
        take: 8,
        select: {
          id: true,
          ticketNumber: true,
          subject: true,
          priority: true,
          status: true,
          lastActivityAt: true,
          school: { select: { name: true, schoolCode: true } },
          category: { select: { name: true } },
          sla: { select: { firstResponseDue: true, firstResponseAt: true, resolutionDue: true, resolutionAt: true } },
          messages: {
            where: { visibility: "PUBLIC" },
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { body: true, createdAt: true, authorType: true },
          },
        },
      }),
    ]);

    const categoryCounts = new Map(categories.map((row) => [row.categoryId, row._count._all]));
    const categoryRows = await tx.supportTicketCategory.findMany({
      where: { id: { in: [...categoryCounts.keys()] } },
      select: { id: true, name: true },
    });
    const countsByStatus = Object.fromEntries(statusGroups.map((row) => [row.status, row._count._all]));
    const statusCount = (status: string) => countsByStatus[status] ?? 0;

    return {
      totalTickets: statusGroups.reduce((total, row) => total + row._count._all, 0),
      newTickets: statusCount("NEW"),
      openTickets: statusCount("OPEN") + statusCount("REOPENED"),
      inProgressTickets: statusCount("IN_PROGRESS") + statusCount("ESCALATED"),
      waitingForCustomer: statusCount("WAITING_FOR_CUSTOMER"),
      waitingForInternalTeam: statusCount("WAITING_FOR_INTERNAL_TEAM"),
      overdueTickets,
      overdueFirstResponse,
      overdueResolution,
      resolvedTickets: statusCount("RESOLVED"),
      closedTickets: statusCount("CLOSED"),
      urgentTickets,
      criticalTickets,
      feedbackResponses: satisfaction._count._all,
      averageSatisfaction: satisfaction._avg.rating,
      averageFirstResponseMinutes: responseTimes[0]?.average_first_response_minutes ?? null,
      averageResolutionMinutes: responseTimes[0]?.average_resolution_minutes ?? null,
      categoryBreakdown: categoryRows
        .map((category) => ({ id: category.id, name: category.name, count: categoryCounts.get(category.id) ?? 0 }))
        .sort((left, right) => right.count - left.count)
        .slice(0, 6),
      attentionTickets: attention.map((ticket) => ({
        ...ticket,
        overdueFirstResponse: ticket.sla ? !ticket.sla.firstResponseAt && ticket.sla.firstResponseDue < now : false,
        overdueResolution: ticket.sla ? !ticket.sla.resolutionAt && ticket.sla.resolutionDue < now : false,
      })),
    };
  });
}

export async function listPlatformSupportFeedback(actor: VerifiedPlatformActor) {
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.support.view_analytics");
    return tx.ticketFeedback.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        ticket: {
          select: {
            id: true,
            ticketNumber: true,
            subject: true,
            school: { select: { name: true, schoolCode: true } },
          },
        },
      },
    });
  });
}

const supportPriorities = ["LOW", "MEDIUM", "HIGH", "URGENT", "CRITICAL"] as const;

export async function listPlatformSupportSlaPolicies(actor: VerifiedPlatformActor) {
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.support.assign");
    const policies = await tx.supportSLAPolicy.findMany({ where: { isActive: true } });
    return supportPriorities.map((priority) => {
      const policy = policies.find((item) => item.priority === priority);
      const fallback = defaultSlaTargets[priority];
      return policy ?? {
        id: null,
        key: `PLATFORM_${priority}`,
        name: `${priority} support target`,
        priority,
        firstResponseMinutes: fallback.firstResponseMinutes,
        resolutionMinutes: fallback.resolutionMinutes,
        businessTimezone: "Asia/Kolkata",
        isActive: false,
        createdAt: null,
        updatedAt: null,
      };
    });
  });
}

export async function updatePlatformSupportSlaPolicy(actor: VerifiedPlatformActor, rawInput: unknown) {
  const parsed = z.object({
    priority: z.enum(supportPriorities),
    firstResponseMinutes: z.number().int().min(1).max(43_200),
    resolutionMinutes: z.number().int().min(1).max(129_600),
    businessTimezone: z.string().trim().min(1).max(64),
  }).strict().safeParse(rawInput);
  if (!parsed.success)
    throw new PlatformSupportError("Enter valid positive SLA targets and a timezone.", 400, "INVALID_INPUT");
  try {
    new Intl.DateTimeFormat("en", { timeZone: parsed.data.businessTimezone });
  } catch {
    throw new PlatformSupportError("Choose a supported timezone identifier.", 400, "INVALID_TIMEZONE");
  }

  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.support.assign");
    const key = `PLATFORM_${parsed.data.priority}`;
    const existing = await tx.supportSLAPolicy.findUnique({ where: { key } });
    const active = await tx.supportSLAPolicy.findFirst({
      where: { priority: parsed.data.priority, isActive: true },
      select: { id: true },
    });
    const targetPolicyId = active?.id ?? existing?.id;
    const saved = targetPolicyId
      ? await tx.supportSLAPolicy.update({
          where: { id: targetPolicyId },
          data: {
            name: `${parsed.data.priority} support target`,
            firstResponseMinutes: parsed.data.firstResponseMinutes,
            resolutionMinutes: parsed.data.resolutionMinutes,
            businessTimezone: parsed.data.businessTimezone,
            isActive: true,
          },
        })
      : await tx.supportSLAPolicy.create({
          data: {
            id: randomUUID(),
            key,
            name: `${parsed.data.priority} support target`,
            priority: parsed.data.priority,
            firstResponseMinutes: parsed.data.firstResponseMinutes,
            resolutionMinutes: parsed.data.resolutionMinutes,
            businessTimezone: parsed.data.businessTimezone,
            isActive: true,
          },
        });
    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "support.sla_policy.updated",
        entityType: "SupportSLAPolicy",
        entityId: saved.id,
        metadata: {
          priority: saved.priority,
          firstResponseMinutes: saved.firstResponseMinutes,
          resolutionMinutes: saved.resolutionMinutes,
          businessTimezone: saved.businessTimezone,
        },
      },
    );
    return saved;
  });
}

export async function createKnowledgeArticle(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = knowledgeArticleInputSchema.safeParse(input);
  if (!parsed.success)
    throw new PlatformSupportError("The knowledge-base article is invalid.", 400, "INVALID_INPUT");
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.knowledge_base.create");
    if (parsed.data.status === "PUBLISHED") await requirePermission(tx, actor, "platform.knowledge_base.publish");
    if (
      await tx.knowledgeBaseArticle.findUnique({
        where: { slug: parsed.data.slug },
        select: { id: true },
      })
    ) {
      throw new PlatformSupportError("This article slug is already in use.", 409, "DUPLICATE");
    }
    const article = await tx.knowledgeBaseArticle.create({
      data: {
        id: randomUUID(),
        slug: parsed.data.slug,
        title: parsed.data.title,
        summary: parsed.data.summary,
        content: sanitizeSupportText(parsed.data.content, 100_000),
        categoryKey: parsed.data.categoryKey,
        audience: parsed.data.audience,
        status: parsed.data.status,
        authorId: actor.userId,
        publishedAt: parsed.data.status === "PUBLISHED" ? new Date() : null,
      },
    });
    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "knowledge_base.article.saved",
        entityType: "KnowledgeBaseArticle",
        entityId: article.id,
        metadata: { status: parsed.data.status },
      },
    );
    return article;
  });
}

export async function listPublishedKnowledgeArticles(actor: VerifiedPlatformActor | null = null) {
  if (actor) {
    return platformTransaction(actor, async (tx) => {
      await requirePermission(tx, actor, "platform.knowledge_base.update");
      return tx.knowledgeBaseArticle.findMany({ orderBy: { updatedAt: "desc" }, take: 100 });
    });
  }
  return getPrismaClient().knowledgeBaseArticle.findMany({
    where: { status: "PUBLISHED", audience: "PUBLIC", publishedAt: { not: null } },
    orderBy: { publishedAt: "desc" },
    take: 100,
  });
}

function validatePlatformSupportAttachment(filename: string, mimeType: string, bytes: Buffer) {
  if (!isAllowedSupportAttachmentMimeType(mimeType))
    throw new PlatformSupportError("This file type is not allowed.", 400, "INVALID_ATTACHMENT");
  if (!hasValidSupportAttachmentSignature(mimeType, bytes))
    throw new PlatformSupportError("The file signature is invalid.", 400, "INVALID_ATTACHMENT");
  if (bytes.length === 0)
    throw new PlatformSupportError("The attachment is empty.", 400, "INVALID_ATTACHMENT");
  assertUploadSize(bytes.length, Number(process.env.SUPPORT_MAX_ATTACHMENT_MB ?? "10"));
  if (sanitizeFilename(filename).length > 255)
    throw new PlatformSupportError("The filename is invalid.", 400, "INVALID_ATTACHMENT");
}

export async function uploadPlatformSupportAttachment(
  actor: VerifiedPlatformActor,
  ticketId: string,
  filename: string,
  mimeType: string,
  bytes: Buffer,
  visibility: "PUBLIC" | "INTERNAL",
) {
  if (!z.uuid().safeParse(ticketId).success)
    throw new PlatformSupportError("Invalid ticket identifier.", 400, "INVALID_INPUT");
  validatePlatformSupportAttachment(filename, mimeType, bytes);
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.support.reply");
    const ticket = await tx.supportTicket.findUnique({
      where: { id: ticketId },
      select: { id: true, schoolId: true },
    });
    if (!ticket) throw new PlatformSupportError("Ticket not found.", 404, "NOT_FOUND");
    const root = getStorageRoot();
    const fileId = randomUUID();
    const storageKey = `private/schools/${ticket.schoolId}/support/${ticketId}/${fileId}`;
    const absolutePath = resolveSafeStoragePath(root, ...storageKey.split("/"));
    await ensureStorageDirectory(
      resolveSafeStoragePath(root, "private", "schools", ticket.schoolId, "support", ticketId),
      root,
    );
    // Scope the quota read to the authorized ticket, never to a request parameter.
    await tx.$queryRaw`SELECT set_config('app.current_school_id', ${ticket.schoolId}, true)`;
    await writeSchoolFiles(tx, ticket.schoolId, [{ path: absolutePath, bytes }], PlatformSupportError);
    const checksum = createHash("sha256").update(bytes).digest("hex");
    const fileAsset = await tx.fileAsset.create({
      data: {
        id: fileId,
        schoolId: ticket.schoolId,
        originalFilename: sanitizeFilename(filename),
        storageKey,
        mimeType,
        sizeBytes: bytes.length,
        checksumSha256: checksum,
        visibility: "PRIVATE",
        category: "SUPPORT",
        lifecycleStatus: "ACTIVE",
      },
    });
    const attachment = await tx.ticketAttachment.create({
      data: {
        id: randomUUID(),
        ticketId,
        schoolId: ticket.schoolId,
        fileAssetId: fileAsset.id,
        visibility,
        originalName: sanitizeFilename(filename),
        mimeType,
        sizeBytes: bytes.length,
      },
    });
    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "support.ticket.attachment.uploaded",
        entityType: "TicketAttachment",
        entityId: attachment.id,
        metadata: { ticketId, visibility, mimeType, sizeBytes: bytes.length },
      },
    );
    return attachment;
  });
}

export async function downloadPlatformSupportAttachment(
  actor: VerifiedPlatformActor,
  ticketId: string,
  attachmentId: string,
) {
  if (!z.uuid().safeParse(ticketId).success || !z.uuid().safeParse(attachmentId).success) {
    throw new PlatformSupportError("Invalid attachment identifier.", 400, "INVALID_INPUT");
  }
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.support.view");
    const attachment = await tx.ticketAttachment.findFirst({
      where: { id: attachmentId, ticketId },
      include: { fileAsset: true },
    });
    if (!attachment) throw new PlatformSupportError("Attachment not found.", 404, "NOT_FOUND");
    const absolutePath = resolveSafeStoragePath(
      getStorageRoot(),
      ...attachment.fileAsset.storageKey.split("/"),
    );
    const bytes = await readFile(absolutePath);
    if (bytes.length !== Number(attachment.fileAsset.sizeBytes))
      throw new PlatformSupportError("Attachment integrity check failed.", 409, "INTEGRITY_ERROR");
    if (attachment.fileAsset.checksumSha256) {
      const checksum = createHash("sha256").update(bytes).digest("hex");
      if (checksum !== attachment.fileAsset.checksumSha256)
        throw new PlatformSupportError(
          "Attachment integrity check failed.",
          409,
          "INTEGRITY_ERROR",
        );
    }
    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "support.ticket.attachment.downloaded",
        entityType: "TicketAttachment",
        entityId: attachment.id,
        metadata: { ticketId, visibility: attachment.visibility },
      },
    );
    return {
      bytes,
      mimeType: attachment.mimeType,
      filename: sanitizeFilename(attachment.originalName),
    };
  });
}
