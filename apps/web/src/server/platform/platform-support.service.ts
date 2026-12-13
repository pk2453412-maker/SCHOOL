import "server-only";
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
  sanitizeSupportText,
  ticketInternalNoteSchema,
  ticketReplyInputSchema,
  ticketAssignmentSchema,
  knowledgeArticleInputSchema,
  isAllowedSupportAttachmentMimeType,
  hasValidSupportAttachmentSignature,
} from "@arclivo/support";
import { z } from "zod";
import { writeFile, unlink, readFile } from "node:fs/promises";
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

export async function listPlatformSupportTickets(
  actor: VerifiedPlatformActor,
  input: unknown = {},
) {
  const parsed = z
    .object({
      page: z.coerce.number().int().min(0).max(10_000).default(0),
      pageSize: z.coerce.number().int().min(1).max(50).default(20),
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
    const where = parsed.data.status ? { status: parsed.data.status } : {};
    const [total, items] = await Promise.all([
      tx.supportTicket.count({ where }),
      tx.supportTicket.findMany({
        where,
        orderBy: { lastActivityAt: "desc" },
        skip: parsed.data.page * parsed.data.pageSize,
        take: parsed.data.pageSize,
        include: {
          school: { select: { id: true, name: true, schoolCode: true } },
          category: true,
          sla: true,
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
        assignments: { where: { active: true }, orderBy: { assignedAt: "desc" } },
        statusHistory: { orderBy: { createdAt: "desc" }, take: 50 },
        messages: {
          where: { visibility: "PUBLIC" },
          orderBy: { createdAt: "asc" },
          include: { attachments: { where: { visibility: "PUBLIC" } } },
        },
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
) {
  if (!z.uuid().safeParse(ticketId).success)
    throw new PlatformSupportError("Invalid ticket identifier.", 400, "INVALID_INPUT");
  const parsed = ticketReplyInputSchema.safeParse(input);
  if (!parsed.success)
    throw new PlatformSupportError("The support reply is invalid.", 400, "INVALID_INPUT");
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.support.reply");
    const ticket = await tx.supportTicket.findUnique({ where: { id: ticketId } });
    if (!ticket) throw new PlatformSupportError("Ticket not found.", 404, "NOT_FOUND");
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
        status: ticket.status === "NEW" ? "IN_PROGRESS" : ticket.status,
        firstResponseAt: ticket.firstResponseAt ?? now,
        lastActivityAt: now,
      },
    });
    if (ticket.status === "NEW") {
      await tx.ticketStatusHistory.create({
        data: {
          id: randomUUID(),
          ticketId,
          schoolId: ticket.schoolId,
          fromStatus: "NEW",
          toStatus: "IN_PROGRESS",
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
    await tx.supportTicket.update({
      where: { id: ticket.id },
      data: { status: "ESCALATED", lastActivityAt: now },
    });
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

export async function createKnowledgeArticle(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = knowledgeArticleInputSchema.safeParse(input);
  if (!parsed.success)
    throw new PlatformSupportError("The knowledge-base article is invalid.", 400, "INVALID_INPUT");
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.knowledge_base.create");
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
    let wrote = false;
    try {
      await ensureStorageDirectory(
        resolveSafeStoragePath(root, "private", "schools", ticket.schoolId, "support", ticketId),
        root,
      );
      await writeFile(absolutePath, bytes, { flag: "wx", mode: 0o600 });
      wrote = true;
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
    } catch (error) {
      if (wrote) await unlink(absolutePath).catch(() => undefined);
      throw error;
    }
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
