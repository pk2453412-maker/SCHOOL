import "server-only";
import { randomUUID, createHash } from "node:crypto";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { nextTenantNumber } from "@arclivo/database/numbering";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { writeAuditEvent } from "@arclivo/database/audit";
import {
  authorizeSchoolPermissionInTransaction,
  type VerifiedSchoolActor,
} from "@arclivo/permissions/server";
import {
  ticketCreateInputSchema,
  ticketReplyInputSchema,
  ticketFeedbackSchema,
  sanitizeSupportText,
  assertTicketTransition,
  calculateSlaDeadline,
  defaultSlaTargets,
  canTransitionTicket,
  featureRequestInputSchema,
  bugReportInputSchema,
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

export class SchoolSupportError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = "SchoolSupportError";
  }
}

function tenant(actor: VerifiedSchoolActor) {
  if (!actor.schoolId || !actor.membershipId) throw new SchoolSupportError("A verified school context is required.", 403, "FORBIDDEN");
  return { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId };
}

async function requirePermission(tx: Prisma.TransactionClient, actor: VerifiedSchoolActor, permission: string) {
  const decision = await authorizeSchoolPermissionInTransaction(tx, { actor, permission });
  if (!decision.allowed) throw new SchoolSupportError("This support action is not authorized.", 403, "FORBIDDEN");
}

export async function listSchoolSupportTickets(actor: VerifiedSchoolActor, input: unknown = {}) {
  const context = tenant(actor);
  const parsed = z.object({
    page: z.coerce.number().int().min(0).max(10_000).default(0),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  }).safeParse(input);
  if (!parsed.success) throw new SchoolSupportError("The ticket filters are invalid.", 400, "INVALID_INPUT");
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    const [canViewSchool, canViewOwn] = await Promise.all([
      authorizeSchoolPermissionInTransaction(tx, { actor, permission: "school.support.view_school" }),
      authorizeSchoolPermissionInTransaction(tx, { actor, permission: "school.support.view_own" }),
    ]);
    if (!canViewSchool.allowed && !canViewOwn.allowed) {
      throw new SchoolSupportError("This support action is not authorized.", 403, "FORBIDDEN");
    }
    const where = {
      schoolId: context.schoolId,
      ...(canViewSchool.allowed ? {} : { createdByUserId: context.actorId }),
    };
    const [total, items] = await Promise.all([
      tx.supportTicket.count({ where }),
      tx.supportTicket.findMany({
        where,
        orderBy: { lastActivityAt: "desc" },
        skip: parsed.data.page * parsed.data.pageSize,
        take: parsed.data.pageSize,
        include: { category: { select: { id: true, name: true } }, sla: true },
      }),
    ]);
    return { items, total, page: parsed.data.page, pageSize: parsed.data.pageSize };
  });
}

export async function getSchoolSupportCategories(actor: VerifiedSchoolActor) {
  const context = tenant(actor);
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.support.view_own");
    return tx.supportTicketCategory.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, description: true, priority: true, isPlanned: true },
    });
  });
}

export async function createSchoolSupportTicket(actor: VerifiedSchoolActor, input: unknown) {
  const context = tenant(actor);
  const parsed = ticketCreateInputSchema.safeParse(input);
  if (!parsed.success) throw new SchoolSupportError("The support ticket is invalid.", 400, "INVALID_INPUT");
  const idempotencyKey = createHash("sha256").update(parsed.data.idempotencyKey).digest("hex");
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.support.create");
    const existing = await tx.supportTicket.findFirst({
      where: { schoolId: context.schoolId, relatedResourceRef: idempotencyKey },
      select: { id: true },
    });
    if (existing) throw new SchoolSupportError("This support submission was already accepted.", 409, "DUPLICATE");
    const category = await tx.supportTicketCategory.findUnique({
      where: { id: parsed.data.categoryId },
      select: { id: true, isActive: true, priority: true },
    });
    if (!category?.isActive) throw new SchoolSupportError("The selected support category is unavailable.", 400, "INVALID_CATEGORY");
    if (parsed.data.branchId) {
      const branch = await tx.branch.findFirst({ where: { id: parsed.data.branchId, schoolId: context.schoolId }, select: { id: true } });
      if (!branch) throw new SchoolSupportError("The selected branch is not in this school.", 400, "INVALID_BRANCH");
    }

    const ticketNumber = await nextTenantNumber(tx, context, {
      seriesKey: "SUPPORT_TICKET",
      prefix: "TKT-",
      padding: 6,
    });
    const now = new Date();
    const target = defaultSlaTargets[parsed.data.priority];
    const ticketId = randomUUID();
    const ticket = await tx.supportTicket.create({
      data: {
        id: ticketId,
        schoolId: context.schoolId,
        branchId: parsed.data.branchId,
        ticketNumber,
        createdByUserId: context.actorId,
        subject: parsed.data.subject,
        description: sanitizeSupportText(parsed.data.description),
        categoryId: category.id,
        priority: parsed.data.priority,
        status: "NEW",
        source: "SCHOOL_PORTAL",
        relatedResourceRef: idempotencyKey,
        lastActivityAt: now,
      },
    });
    await tx.ticketMessage.create({
      data: {
        id: randomUUID(),
        ticketId,
        schoolId: context.schoolId,
        authorId: context.actorId,
        authorType: "CUSTOMER",
        visibility: "PUBLIC",
        body: sanitizeSupportText(parsed.data.description),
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
          priority: parsed.data.priority,
          firstResponseMinutes: target.firstResponseMinutes,
          resolutionMinutes: target.resolutionMinutes,
          calendar: "UTC",
        },
        firstResponseDue: calculateSlaDeadline(now, target.firstResponseMinutes),
        resolutionDue: calculateSlaDeadline(now, target.resolutionMinutes),
      },
    });
    await writeAuditEvent(tx, context, {
      action: "support.ticket.created",
      entityType: "SupportTicket",
      entityId: ticket.id,
      metadata: { ticketNumber, categoryId: category.id, priority: parsed.data.priority },
    });
    return ticket;
  });
}

export async function getSchoolSupportTicket(actor: VerifiedSchoolActor, ticketId: string) {
  const context = tenant(actor);
  if (!z.uuid().safeParse(ticketId).success) throw new SchoolSupportError("Invalid ticket identifier.", 400, "INVALID_INPUT");
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.support.view_own");
    const schoolView = await authorizeSchoolPermissionInTransaction(tx, { actor, permission: "school.support.view_school" });
    const ticket = await tx.supportTicket.findFirst({
      where: {
        id: ticketId,
        schoolId: context.schoolId,
        ...(schoolView.allowed ? {} : { createdByUserId: context.actorId }),
      },
      include: {
        category: true,
        sla: true,
        statusHistory: { orderBy: { createdAt: "desc" }, take: 20 },
        messages: {
          where: { visibility: "PUBLIC" },
          orderBy: { createdAt: "asc" },
          include: { attachments: { where: { visibility: "PUBLIC" } } },
        },
      },
    });
    if (!ticket) throw new SchoolSupportError("Ticket not found.", 404, "NOT_FOUND");
    return ticket;
  });
}

export async function replySchoolSupportTicket(actor: VerifiedSchoolActor, ticketId: string, input: unknown) {
  const context = tenant(actor);
  if (!z.uuid().safeParse(ticketId).success) throw new SchoolSupportError("Invalid ticket identifier.", 400, "INVALID_INPUT");
  const parsed = ticketReplyInputSchema.safeParse(input);
  if (!parsed.success) throw new SchoolSupportError("The ticket reply is invalid.", 400, "INVALID_INPUT");
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.support.reply");
    const ticket = await tx.supportTicket.findFirst({
      where: { id: ticketId, schoolId: context.schoolId, createdByUserId: context.actorId },
    });
    if (!ticket) throw new SchoolSupportError("Ticket not found.", 404, "NOT_FOUND");
    if (["CLOSED","CANCELLED"].includes(ticket.status)) throw new SchoolSupportError("This ticket cannot receive replies.", 409, "CONFLICT");
    const now = new Date();
    await tx.ticketMessage.create({
      data: {
        id: randomUUID(),
        ticketId,
        schoolId: context.schoolId,
        authorId: context.actorId,
        authorType: "CUSTOMER",
        visibility: "PUBLIC",
        body: sanitizeSupportText(parsed.data.body),
      },
    });
    await tx.supportTicket.update({
      where: { id: ticket.id },
      data: { status: "OPEN", lastActivityAt: now, updatedAt: now },
    });
    await tx.ticketStatusHistory.create({
      data: {
        id: randomUUID(),
        ticketId,
        schoolId: context.schoolId,
        fromStatus: ticket.status,
        toStatus: "OPEN",
        actorId: context.actorId,
        reason: "Customer reply",
      },
    });
    await writeAuditEvent(tx, context, {
      action: "support.ticket.reply",
      entityType: "SupportTicket",
      entityId: ticket.id,
      metadata: { source: "CUSTOMER" },
    });
    return { replied: true };
  });
}

export async function reopenSchoolSupportTicket(actor: VerifiedSchoolActor, ticketId: string, input: unknown) {
  const context = tenant(actor);
  if (!z.uuid().safeParse(ticketId).success) throw new SchoolSupportError("Invalid ticket identifier.", 400, "INVALID_INPUT");
  const parsed = z.object({ reason: z.string().trim().min(1).max(500) }).strict().safeParse(input);
  if (!parsed.success) throw new SchoolSupportError("A reopen reason is required.", 400, "INVALID_INPUT");
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.support.reopen");
    const ticket = await tx.supportTicket.findFirst({ where: { id: ticketId, schoolId: context.schoolId, createdByUserId: context.actorId } });
    if (!ticket) throw new SchoolSupportError("Ticket not found.", 404, "NOT_FOUND");
    if (!canTransitionTicket(ticket.status, "REOPENED")) throw new SchoolSupportError("This ticket cannot be reopened.", 409, "CONFLICT");
    await tx.supportTicket.update({
      where: { id: ticket.id },
      data: { status: "REOPENED", lastActivityAt: new Date(), cancelledAt: null },
    });
    await tx.ticketStatusHistory.create({
      data: {
        id: randomUUID(),
        ticketId,
        schoolId: context.schoolId,
        fromStatus: ticket.status,
        toStatus: "REOPENED",
        actorId: context.actorId,
        reason: parsed.data.reason,
      },
    });
    await writeAuditEvent(tx, context, {
      action: "support.ticket.reopened",
      entityType: "SupportTicket",
      entityId: ticket.id,
      metadata: { reason: parsed.data.reason },
    });
    return { reopened: true };
  });
}

export async function submitSchoolSupportFeedback(actor: VerifiedSchoolActor, ticketId: string, input: unknown) {
  const context = tenant(actor);
  if (!z.uuid().safeParse(ticketId).success) throw new SchoolSupportError("Invalid ticket identifier.", 400, "INVALID_INPUT");
  const parsed = ticketFeedbackSchema.safeParse(input);
  if (!parsed.success) throw new SchoolSupportError("The feedback is invalid.", 400, "INVALID_INPUT");
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.support.submit_feedback");
    const ticket = await tx.supportTicket.findFirst({
      where: { id: ticketId, schoolId: context.schoolId, createdByUserId: context.actorId, status: "RESOLVED" },
    });
    if (!ticket) throw new SchoolSupportError("Feedback is only available for resolved tickets.", 409, "CONFLICT");
    const existing = await tx.ticketFeedback.findUnique({ where: { ticketId } });
    if (existing) throw new SchoolSupportError("Feedback was already submitted.", 409, "DUPLICATE");
    const feedback = await tx.ticketFeedback.create({
      data: {
        id: randomUUID(),
        ticketId,
        schoolId: context.schoolId,
        rating: parsed.data.rating,
        resolved: parsed.data.resolved,
        comment: parsed.data.comment ? sanitizeSupportText(parsed.data.comment, 1000) : null,
      },
    });
    await writeAuditEvent(tx, context, {
      action: "support.ticket.feedback",
      entityType: "TicketFeedback",
      entityId: feedback.id,
      metadata: { rating: parsed.data.rating, resolved: parsed.data.resolved },
    });
    return feedback;
  });
}

export async function createSchoolFeatureRequest(actor: VerifiedSchoolActor, input: unknown) {
  const context = tenant(actor);
  const parsed = featureRequestInputSchema.safeParse(input);
  if (!parsed.success) throw new SchoolSupportError("The feature request is invalid.", 400, "INVALID_INPUT");
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.support.create");
    const request = await tx.featureRequest.create({
      data: {
        id: randomUUID(),
        schoolId: context.schoolId,
        submittedBy: context.actorId,
        title: parsed.data.title,
        description: sanitizeSupportText(parsed.data.description, 20_000),
        module: parsed.data.module,
        useCase: sanitizeSupportText(parsed.data.useCase, 20_000),
      },
    });
    await writeAuditEvent(tx, context, {
      action: "feature_request.submitted",
      entityType: "FeatureRequest",
      entityId: request.id,
      metadata: { module: parsed.data.module },
    });
    return request;
  });
}

export async function createSchoolBugReport(actor: VerifiedSchoolActor, input: unknown) {
  const context = tenant(actor);
  const parsed = bugReportInputSchema.safeParse(input);
  if (!parsed.success) throw new SchoolSupportError("The bug report is invalid.", 400, "INVALID_INPUT");
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.support.create");
    const report = await tx.bugReport.create({
      data: {
        id: randomUUID(),
        schoolId: context.schoolId,
        submittedBy: context.actorId,
        module: parsed.data.module,
        summary: parsed.data.summary,
        expected: sanitizeSupportText(parsed.data.expected, 20_000),
        actual: sanitizeSupportText(parsed.data.actual, 20_000),
        reproduction: sanitizeSupportText(parsed.data.reproduction, 20_000),
        browserVersion: parsed.data.browserVersion,
        impactLevel: parsed.data.impactLevel,
        safeDiagnosticRef: parsed.data.safeDiagnosticRef,
      },
    });
    await writeAuditEvent(tx, context, {
      action: "bug_report.submitted",
      entityType: "BugReport",
      entityId: report.id,
      metadata: { module: parsed.data.module, impactLevel: parsed.data.impactLevel },
    });
    return report;
  });
}

function validateSupportAttachment(filename: string, mimeType: string, bytes: Buffer) {
  if (!isAllowedSupportAttachmentMimeType(mimeType)) throw new SchoolSupportError("This file type is not allowed.", 400, "INVALID_ATTACHMENT");
  if (!hasValidSupportAttachmentSignature(mimeType, bytes)) {
    throw new SchoolSupportError("The file signature is invalid.", 400, "INVALID_ATTACHMENT");
  }
  if (bytes.length === 0) throw new SchoolSupportError("The attachment is empty.", 400, "INVALID_ATTACHMENT");
  assertUploadSize(bytes.length, Number(process.env.SUPPORT_MAX_ATTACHMENT_MB ?? "10"));
  if (sanitizeFilename(filename).length > 255) throw new SchoolSupportError("The filename is invalid.", 400, "INVALID_ATTACHMENT");
}

export async function uploadSchoolSupportAttachment(
  actor: VerifiedSchoolActor,
  ticketId: string,
  filename: string,
  mimeType: string,
  bytes: Buffer,
) {
  const context = tenant(actor);
  if (!z.uuid().safeParse(ticketId).success) throw new SchoolSupportError("Invalid ticket identifier.", 400, "INVALID_INPUT");
  validateSupportAttachment(filename, mimeType, bytes);
  const root = getStorageRoot();
  const fileId = randomUUID();
  const storageKey = `private/schools/${context.schoolId}/support/${ticketId}/${fileId}`;
  const absolutePath = resolveSafeStoragePath(root, ...storageKey.split("/"));
  let wrote = false;
  try {
    await ensureStorageDirectory(resolveSafeStoragePath(root, "private", "schools", context.schoolId, "support", ticketId), root);
    await writeFile(absolutePath, bytes, { flag: "wx", mode: 0o600 });
    wrote = true;
    const checksum = createHash("sha256").update(bytes).digest("hex");
    return await withTenantTransaction(getPrismaClient(), context, async (tx) => {
      await requirePermission(tx, actor, "school.support.reply");
      const ticket = await tx.supportTicket.findFirst({
        where: { id: ticketId, schoolId: context.schoolId, createdByUserId: context.actorId },
        select: { id: true },
      });
      if (!ticket) throw new SchoolSupportError("Ticket not found.", 404, "NOT_FOUND");
      const fileAsset = await tx.fileAsset.create({
        data: {
          id: fileId,
          schoolId: context.schoolId,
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
          schoolId: context.schoolId,
          fileAssetId: fileAsset.id,
          visibility: "PUBLIC",
          originalName: sanitizeFilename(filename),
          mimeType,
          sizeBytes: bytes.length,
        },
      });
      await writeAuditEvent(tx, context, {
        action: "support.ticket.attachment.uploaded",
        entityType: "TicketAttachment",
        entityId: attachment.id,
        metadata: { ticketId, mimeType, sizeBytes: bytes.length },
      });
      return attachment;
    });
  } catch (error) {
    if (wrote) await unlink(absolutePath).catch(() => undefined);
    throw error;
  }
}

export async function downloadSchoolSupportAttachment(actor: VerifiedSchoolActor, ticketId: string, attachmentId: string) {
  const context = tenant(actor);
  if (!z.uuid().safeParse(ticketId).success || !z.uuid().safeParse(attachmentId).success) {
    throw new SchoolSupportError("Invalid attachment identifier.", 400, "INVALID_INPUT");
  }
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.support.view_own");
    const schoolView = await authorizeSchoolPermissionInTransaction(tx, { actor, permission: "school.support.view_school" });
    const attachment = await tx.ticketAttachment.findFirst({
      where: {
        id: attachmentId,
        ticketId,
        schoolId: context.schoolId,
        visibility: "PUBLIC",
        ...(schoolView.allowed ? {} : { ticket: { createdByUserId: context.actorId } }),
      },
      include: { fileAsset: true },
    });
    if (!attachment) throw new SchoolSupportError("Attachment not found.", 404, "NOT_FOUND");
    const absolutePath = resolveSafeStoragePath(getStorageRoot(), ...attachment.fileAsset.storageKey.split("/"));
    const bytes = await readFile(absolutePath);
    if (bytes.length !== Number(attachment.fileAsset.sizeBytes)) throw new SchoolSupportError("Attachment integrity check failed.", 409, "INTEGRITY_ERROR");
    if (attachment.fileAsset.checksumSha256) {
      const checksum = createHash("sha256").update(bytes).digest("hex");
      if (checksum !== attachment.fileAsset.checksumSha256) throw new SchoolSupportError("Attachment integrity check failed.", 409, "INTEGRITY_ERROR");
    }
    await writeAuditEvent(tx, context, {
      action: "support.ticket.attachment.downloaded",
      entityType: "TicketAttachment",
      entityId: attachment.id,
      metadata: { ticketId },
    });
    return { bytes, mimeType: attachment.mimeType, filename: sanitizeFilename(attachment.originalName) };
  });
}
