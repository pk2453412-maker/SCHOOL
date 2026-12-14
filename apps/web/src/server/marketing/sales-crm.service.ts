import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import {
  authorizePlatformPermissionInTransaction,
  type VerifiedPlatformActor,
} from "@arclivo/permissions/server";
import {
  assertValidSalesTransition,
  contactInquiryInputSchema,
  demoRequestInputSchema,
  leadAssignSchema,
  leadUpdateSchema,
  salesLeadStatuses,
  type SalesLeadStatusValue,
} from "./marketing-schemas";

export class SalesCrmError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code:
      | "INVALID_INPUT"
      | "FORBIDDEN"
      | "NOT_FOUND"
      | "CONFLICT"
      | "PERSISTENCE_UNAVAILABLE",
  ) {
    super(message);
    this.name = "SalesCrmError";
  }
}

function generateLeadReferenceCode(): string {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = randomBytes(3).toString("hex").toUpperCase();
  return `ARC-INQ-${stamp}-${suffix}`;
}

async function withPublicSalesIntakeTransaction<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return getPrismaClient().$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.public_sales_intake', 'enabled', true)`;
    return operation(tx);
  });
}

async function hasPlatformPermission(
  tx: Prisma.TransactionClient,
  actor: VerifiedPlatformActor,
  permission: string,
): Promise<boolean> {
  const res = await authorizePlatformPermissionInTransaction(tx, { actor, permission });
  return res.allowed && res.scope === "PLATFORM";
}

function platformTx<T>(
  actor: VerifiedPlatformActor,
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  if (!actor.platformMembershipId) {
    throw new SalesCrmError("A verified platform context is required.", 403, "FORBIDDEN");
  }
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId },
    operation,
  );
}

/**
 * Persist a verified demo booking request into `SalesLead` CRM with idempotency,
 * separate consent logging, and outbox/audit trail entries without fabricating confirmed
 * meeting slots or dispatching live emails during unconfigured runtime.
 */
export async function submitPublicDemoRequest(rawInput: unknown) {
  const parsed = demoRequestInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new SalesCrmError(
      parsed.error.issues[0]?.message ?? "The demo consultation request is incomplete.",
      400,
      "INVALID_INPUT",
    );
  }
  const input = parsed.data;
  const preferredDate =
    input.preferredConsultationDate && !Number.isNaN(Date.parse(input.preferredConsultationDate))
      ? new Date(input.preferredConsultationDate)
      : null;

  try {
    return await withPublicSalesIntakeTransaction(async (tx) => {
      if (input.idempotencyKey) {
        const existing = await tx.salesLead.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
          select: {
            id: true,
            referenceCode: true,
            schoolName: true,
            productInterests: true,
            status: true,
            createdAt: true,
          },
        });
        if (existing) {
          return {
            duplicateReplay: true,
            leadId: existing.id,
            referenceCode: existing.referenceCode,
            schoolName: existing.schoolName,
            productInterests: existing.productInterests,
            status: existing.status,
            schedulingStatus: "PENDING_CONFIRMATION",
            createdAt: existing.createdAt,
          };
        }
      }

      const leadId = randomUUID();
      const referenceCode = generateLeadReferenceCode();
      const created = await tx.salesLead.create({
        data: {
          id: leadId,
          referenceCode,
          inquiryType: input.estimatedBranches > 1 ? "SCHOOL_GROUP" : input.selectedPlanCode ? "PRICING_CONSULTATION" : input.selectedTemplateSlug ? "TEMPLATE_INQUIRY" : "DEMO_REQUEST",
          status: "DEMO_REQUESTED",
          contactName: input.contactName,
          email: input.email.toLowerCase(),
          phone: input.phone,
          contactRole: input.contactRole,
          schoolName: input.schoolName,
          city: input.city,
          stateProvince: input.stateProvince,
          schoolType: input.schoolType ?? null,
          estimatedStudentCount: input.estimatedStudentCount ?? null,
          estimatedBranches: input.estimatedBranches,
          productInterests: input.productInterests,
          selectedPlanCode: input.selectedPlanCode ?? null,
          selectedTemplateSlug: input.selectedTemplateSlug ?? null,
          existingSoftware: input.existingSoftware ?? null,
          preferredContactMethod: input.preferredContactMethod,
          preferredConsultationDate: preferredDate,
          notes: input.notes ?? null,
          leadSource: input.leadSource,
          sourcePage: input.sourcePage,
          utmSource: input.utmSource ?? null,
          utmMedium: input.utmMedium ?? null,
          utmCampaign: input.utmCampaign ?? null,
          utmContent: input.utmContent ?? null,
          privacyNoticeAccepted: input.privacyNoticeAccepted,
          promotionalConsent: input.promotionalConsent,
          idempotencyKey: input.idempotencyKey ?? null,
        },
        select: {
          id: true,
          referenceCode: true,
          schoolName: true,
          productInterests: true,
          status: true,
          createdAt: true,
        },
      });

      await tx.leadConsentRecord.create({
        data: {
          id: randomUUID(),
          leadId: created.id,
          email: input.email.toLowerCase(),
          purpose: "CONSULTATION_PROCESSING",
          granted: true,
          policyVersion: "v1.0-review",
        },
      });

      if (input.promotionalConsent) {
        await tx.leadConsentRecord.create({
          data: {
            id: randomUUID(),
            leadId: created.id,
            email: input.email.toLowerCase(),
            purpose: "PROMOTIONAL_OPT_IN",
            granted: true,
            policyVersion: "v1.0-review",
          },
        });
      }

      await tx.salesLeadActivity.createMany({
        data: [
          {
            id: randomUUID(),
            leadId: created.id,
            activityType: "STATUS_CHANGE",
            newStatus: "DEMO_REQUESTED",
            summary: `Consultation request submitted from ${input.sourcePage} (${input.leadSource}). Pending sales review.`,
          },
          {
            id: randomUUID(),
            leadId: created.id,
            activityType: "NOTIFICATION_QUEUED",
            summary: "New demo request recorded for authorized platform sales team review (sandbox notification entry).",
          },
        ],
      });

      return {
        duplicateReplay: false,
        leadId: created.id,
        referenceCode: created.referenceCode,
        schoolName: created.schoolName,
        productInterests: created.productInterests,
        status: created.status,
        schedulingStatus: "PENDING_CONFIRMATION",
        createdAt: created.createdAt,
      };
    });
  } catch (err) {
    if (err instanceof SalesCrmError) throw err;
    throw new SalesCrmError(
      "Unable to store your consultation request right now because the database service is unavailable.",
      503,
      "PERSISTENCE_UNAVAILABLE",
    );
  }
}

export async function submitPublicContactInquiry(rawInput: unknown) {
  const parsed = contactInquiryInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new SalesCrmError(
      parsed.error.issues[0]?.message ?? "Please complete all required inquiry fields.",
      400,
      "INVALID_INPUT",
    );
  }
  const input = parsed.data;

  try {
    return await withPublicSalesIntakeTransaction(async (tx) => {
      if (input.idempotencyKey) {
        const existing = await tx.salesLead.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
          select: { id: true, referenceCode: true, schoolName: true, status: true, createdAt: true },
        });
        if (existing) {
          return {
            duplicateReplay: true,
            leadId: existing.id,
            referenceCode: existing.referenceCode,
            schoolName: existing.schoolName,
            status: existing.status,
            createdAt: existing.createdAt,
          };
        }
      }

      const inquiryType =
        input.inquiryCategory === "school-group-inquiry"
          ? "SCHOOL_GROUP"
          : input.inquiryCategory === "pricing-consultation"
            ? "PRICING_CONSULTATION"
            : "CONTACT_INQUIRY";

      const leadId = randomUUID();
      const referenceCode = generateLeadReferenceCode();
      const created = await tx.salesLead.create({
        data: {
          id: leadId,
          referenceCode,
          inquiryType,
          status: "NEW",
          contactName: input.contactName,
          email: input.email.toLowerCase(),
          phone: input.phone,
          contactRole: input.contactRole,
          schoolName: input.schoolName,
          city: input.city,
          stateProvince: input.stateProvince,
          estimatedBranches: input.estimatedBranches,
          productInterests: [input.inquiryCategory],
          notes: input.message,
          leadSource: `contact-${input.inquiryCategory}`,
          sourcePage: input.sourcePage,
          privacyNoticeAccepted: input.privacyNoticeAccepted,
          promotionalConsent: input.promotionalConsent,
          idempotencyKey: input.idempotencyKey ?? null,
        },
        select: { id: true, referenceCode: true, schoolName: true, status: true, createdAt: true },
      });

      await tx.salesLeadActivity.create({
        data: {
          id: randomUUID(),
          leadId: created.id,
          activityType: "STATUS_CHANGE",
          newStatus: "NEW",
          summary: `Contact inquiry received (${input.inquiryCategory}).`,
        },
      });

      return {
        duplicateReplay: false,
        leadId: created.id,
        referenceCode: created.referenceCode,
        schoolName: created.schoolName,
        status: created.status,
        createdAt: created.createdAt,
      };
    });
  } catch (err) {
    if (err instanceof SalesCrmError) throw err;
    throw new SalesCrmError(
      "Unable to save your inquiry because the database service is unavailable.",
      503,
      "PERSISTENCE_UNAVAILABLE",
    );
  }
}

export async function listSalesLeads(
  actor: VerifiedPlatformActor,
  filters: { q?: string; status?: string; assignedToUserId?: string; page?: number; pageSize?: number } = {},
) {
  return platformTx(actor, async (tx) => {
    const canView =
      (await hasPlatformPermission(tx, actor, "platform.sales.leads.view")) ||
      (await hasPlatformPermission(tx, actor, "platform.sales.view_leads"));
    if (!canView) {
      throw new SalesCrmError("Sales lead directory access is forbidden.", 403, "FORBIDDEN");
    }

    const canAssignAll = await hasPlatformPermission(tx, actor, "platform.sales.leads.assign");
    const page = Math.max(0, filters.page ?? 0);
    const pageSize = Math.min(50, Math.max(1, filters.pageSize ?? 25));

    const where: Prisma.SalesLeadWhereInput = {};
    if (!canAssignAll) {
      // Sales representatives inspect solely leads assigned directly to them
      where.assignedToUserId = actor.userId;
    } else if (filters.assignedToUserId === "unassigned") {
      where.assignedToUserId = null;
    } else if (filters.assignedToUserId) {
      where.assignedToUserId = filters.assignedToUserId;
    }

    if (filters.status && salesLeadStatuses.includes(filters.status as SalesLeadStatusValue)) {
      where.status = filters.status as SalesLeadStatusValue;
    }

    if (filters.q?.trim()) {
      const q = filters.q.trim();
      where.OR = [
        { schoolName: { contains: q, mode: "insensitive" } },
        { contactName: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { referenceCode: { contains: q, mode: "insensitive" } },
      ];
    }

    const [items, total] = await Promise.all([
      tx.salesLead.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: page * pageSize,
        take: pageSize,
      }),
      tx.salesLead.count({ where }),
    ]);

    return { items, total, canAssignAll };
  });
}

export async function getSalesLeadDetail(actor: VerifiedPlatformActor, leadId: string) {
  return platformTx(actor, async (tx) => {
    const canView =
      (await hasPlatformPermission(tx, actor, "platform.sales.leads.view")) ||
      (await hasPlatformPermission(tx, actor, "platform.sales.view_leads"));
    if (!canView) {
      throw new SalesCrmError("Forbidden", 403, "FORBIDDEN");
    }
    const canAssignAll = await hasPlatformPermission(tx, actor, "platform.sales.leads.assign");

    const lead = await tx.salesLead.findUnique({
      where: { id: leadId },
      include: {
        activities: { orderBy: { createdAt: "desc" }, take: 50 },
        tasks: { orderBy: { dueAt: "asc" }, take: 20 },
        consents: true,
      },
    });
    if (!lead) throw new SalesCrmError("Lead not found", 404, "NOT_FOUND");
    if (!canAssignAll && lead.assignedToUserId !== actor.userId) {
      throw new SalesCrmError("You can inspect only leads assigned directly to you.", 403, "FORBIDDEN");
    }
    return { lead, canAssignAll };
  });
}

export async function assignSalesLead(
  actor: VerifiedPlatformActor,
  leadId: string,
  rawInput: unknown,
) {
  const parsed = leadAssignSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new SalesCrmError("Invalid assignment request.", 400, "INVALID_INPUT");
  }
  return platformTx(actor, async (tx) => {
    const canAssign = await hasPlatformPermission(tx, actor, "platform.sales.leads.assign");
    if (!canAssign) {
      throw new SalesCrmError("Lead assignment requires platform.sales.leads.assign permission.", 403, "FORBIDDEN");
    }

    const lead = await tx.salesLead.findUnique({ where: { id: leadId } });
    if (!lead) throw new SalesCrmError("Lead not found", 404, "NOT_FOUND");

    const assignee = await tx.platformMembership.findFirst({
      where: { userId: parsed.data.assignedToUserId, status: "ACTIVE" },
      select: { id: true, userId: true },
    });
    if (!assignee) {
      throw new SalesCrmError("Target assignee does not hold an active platform membership.", 400, "INVALID_INPUT");
    }

    const nextStatus: SalesLeadStatusValue =
      lead.status === "NEW" || lead.status === "DEMO_REQUESTED" ? "ASSIGNED" : lead.status;

    const updated = await tx.salesLead.update({
      where: { id: lead.id },
      data: { assignedToUserId: assignee.userId, status: nextStatus },
    });

    await tx.salesLeadActivity.create({
      data: {
        id: randomUUID(),
        leadId: lead.id,
        actorUserId: actor.userId,
        activityType: "ASSIGNMENT",
        previousStatus: lead.status,
        newStatus: nextStatus,
        summary: parsed.data.note ?? `Lead assigned to representative ${assignee.userId}.`,
      },
    });

    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "sales.lead.assigned",
        entityType: "SalesLead",
        entityId: lead.id,
        metadata: { assigneeUserId: assignee.userId, nextStatus },
      },
    );

    return updated;
  });
}

export async function updateSalesLeadWorkflow(
  actor: VerifiedPlatformActor,
  leadId: string,
  rawInput: unknown,
) {
  const parsed = leadUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new SalesCrmError("Invalid lead workflow payload.", 400, "INVALID_INPUT");
  }
  const input = parsed.data;

  return platformTx(actor, async (tx) => {
    const canManage =
      (await hasPlatformPermission(tx, actor, "platform.sales.leads.manage")) ||
      (await hasPlatformPermission(tx, actor, "platform.sales.manage_leads"));
    if (!canManage) {
      throw new SalesCrmError("Updating sales leads is forbidden.", 403, "FORBIDDEN");
    }
    const canAssignAll = await hasPlatformPermission(tx, actor, "platform.sales.leads.assign");

    const lead = await tx.salesLead.findUnique({ where: { id: leadId } });
    if (!lead) throw new SalesCrmError("Lead not found", 404, "NOT_FOUND");
    if (!canAssignAll && lead.assignedToUserId !== actor.userId) {
      throw new SalesCrmError("You can modify only leads assigned to you.", 403, "FORBIDDEN");
    }

    const nextStatus = input.status ?? lead.status;
    try {
      assertValidSalesTransition(lead.status, nextStatus);
    } catch (err) {
      throw new SalesCrmError((err as Error).message, 409, "CONFLICT");
    }

    const followUpDue =
      input.followUpDueAt && !Number.isNaN(Date.parse(input.followUpDueAt))
        ? new Date(input.followUpDueAt)
        : null;

    const updated = await tx.salesLead.update({
      where: { id: lead.id },
      data: {
        status: nextStatus,
        lostReason: nextStatus === "LOST" ? input.lostReason ?? lead.lostReason : lead.lostReason,
        followUpAt: followUpDue ?? lead.followUpAt,
      },
    });

    if (input.status || input.note) {
      await tx.salesLeadActivity.create({
        data: {
          id: randomUUID(),
          leadId: lead.id,
          actorUserId: actor.userId,
          activityType: input.status ? "STATUS_CHANGE" : "NOTE",
          previousStatus: lead.status,
          newStatus: nextStatus,
          summary: input.note ?? `Pipeline status updated to ${nextStatus}.`,
          nextFollowUpAt: followUpDue,
        },
      });
    }

    if (input.followUpTitle && followUpDue) {
      await tx.salesFollowUpTask.create({
        data: {
          id: randomUUID(),
          leadId: lead.id,
          assignedToUserId: lead.assignedToUserId ?? actor.userId,
          title: input.followUpTitle,
          status: "PENDING",
          dueAt: followUpDue,
        },
      });
    }

    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "sales.lead.updated",
        entityType: "SalesLead",
        entityId: lead.id,
        metadata: { previousStatus: lead.status, nextStatus },
      },
    );

    return updated;
  });
}

export async function getSalesPipelineAnalytics(actor: VerifiedPlatformActor) {
  return platformTx(actor, async (tx) => {
    const canView =
      (await hasPlatformPermission(tx, actor, "platform.sales.analytics.view")) ||
      (await hasPlatformPermission(tx, actor, "platform.sales.leads.view"));
    if (!canView) {
      throw new SalesCrmError("Sales analytics access is forbidden.", 403, "FORBIDDEN");
    }
    const canAssignAll = await hasPlatformPermission(tx, actor, "platform.sales.leads.assign");
    const scopeWhere: Prisma.SalesLeadWhereInput = canAssignAll ? {} : { assignedToUserId: actor.userId };

    const [byStatus, bySource, overdueTasks] = await Promise.all([
      tx.salesLead.groupBy({ by: ["status"], where: scopeWhere, _count: { _all: true } }),
      tx.salesLead.groupBy({ by: ["leadSource"], where: scopeWhere, _count: { _all: true } }),
      tx.salesFollowUpTask.count({
        where: {
          status: "PENDING",
          dueAt: { lt: new Date() },
          ...(canAssignAll ? {} : { assignedToUserId: actor.userId }),
        },
      }),
    ]);

    return {
      byStatus: byStatus.map((row) => ({ status: row.status, count: row._count._all })),
      bySource: bySource.map((row) => ({ source: row.leadSource, count: row._count._all })),
      overdueFollowUps: overdueTasks,
    };
  });
}
