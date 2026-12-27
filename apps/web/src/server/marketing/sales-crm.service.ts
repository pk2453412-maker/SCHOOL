import "server-only";
import { salesDayBounds } from "@/features/sales/sales-time";
import { randomBytes, randomUUID } from "node:crypto";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import {
  authorizePlatformPermissionInTransaction,
  type VerifiedPlatformActor,
} from "@arclivo/permissions/server";
import { z } from "zod";
import {
  assertValidSalesTransition,
  contactInquiryInputSchema,
  demoRequestInputSchema,
  leadAssignSchema,
  leadCreateSchema,
  leadUpdateSchema,
  salesLeadStatuses,
  salesProspectStages,
  sanitizeSalesText,
  type SalesLeadStatusValue,
  type SalesProspectStageValue,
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

export function generateSalesReferenceCode(prefix: "INQ" | "PRS" | "DEM" | "ONB"): string {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = randomBytes(3).toString("hex").toUpperCase();
  return `ARC-${prefix}-${stamp}-${suffix}`;
}

export function assertValidUuid(value: string, label = "record"): string {
  const parsed = z.string().uuid().safeParse(value);
  if (!parsed.success) {
    throw new SalesCrmError(`Invalid ${label} identifier.`, 400, "INVALID_INPUT");
  }
  return parsed.data;
}

export async function withPublicSalesIntakeTransaction<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return getPrismaClient().$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.public_sales_intake', 'enabled', true)`;
    return operation(tx);
  });
}

async function resolvePublicPartnerReferral(tx: Prisma.TransactionClient, referralCode?: string): Promise<string | null> {
  if (!referralCode) return null;
  const [partner] = await tx.$queryRaw<Array<{ user_id: string | null }>>`
    SELECT public.resolve_sales_partner_referral(${referralCode}) AS user_id`;
  if (!partner?.user_id) throw new SalesCrmError("This partner referral link is no longer active.", 400, "INVALID_INPUT");
  return partner.user_id;
}

async function assertNoDuplicatePublicLead(
  tx: Prisma.TransactionClient,
  input: { schoolName: string; city: string; email: string; phone: string },
): Promise<void> {
  const schoolName = sanitizeSalesText(input.schoolName);
  const city = sanitizeSalesText(input.city);
  const email = input.email.trim().toLowerCase();
  const phone = input.phone.replace(/\D/g, "");
  const keys = [
    ...(email ? [`email:${email}`] : []),
    `phone:${phone}`,
    `school:${schoolName.normalize("NFKC").trim().toLocaleLowerCase("en")}:${city.normalize("NFKC").trim().toLocaleLowerCase("en")}`,
  ].sort();
  for (const key of keys) await tx.$queryRaw`SELECT 1 AS acquired FROM pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  const [result] = await tx.$queryRaw<Array<{ duplicate: boolean }>>`
    SELECT public.sales_lead_duplicate_exists(${schoolName}, ${city}, ${email || null}, ${phone}) AS duplicate`;
  if (result?.duplicate) throw new SalesCrmError("An active school inquiry with matching contact or school details already exists.", 409, "CONFLICT");
}

export async function hasPlatformPermission(
  tx: Prisma.TransactionClient,
  actor: VerifiedPlatformActor,
  permission: string,
): Promise<boolean> {
  const res = await authorizePlatformPermissionInTransaction(tx, { actor, permission });
  return res.allowed && res.scope === "PLATFORM";
}

export function platformTx<T>(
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
    { maxWait: 10_000, timeout: 15_000 },
  );
}

export async function resolveSalesPermissions(
  tx: Prisma.TransactionClient,
  actor: VerifiedPlatformActor,
) {
  const [
    canViewLeadsLegacy,
    canViewLeads,
    canManageLeadsLegacy,
    canManageLeads,
    canAssignAll,
    canViewProspects,
    canManageProspects,
    canBookDemos,
    canManageOnboarding,
    canViewAnalytics,
    canCreateSchools,
  ] = await Promise.all([
    hasPlatformPermission(tx, actor, "platform.sales.view_leads"),
    hasPlatformPermission(tx, actor, "platform.sales.leads.view"),
    hasPlatformPermission(tx, actor, "platform.sales.manage_leads"),
    hasPlatformPermission(tx, actor, "platform.sales.leads.manage"),
    hasPlatformPermission(tx, actor, "platform.sales.leads.assign"),
    hasPlatformPermission(tx, actor, "platform.sales.view_prospects"),
    hasPlatformPermission(tx, actor, "platform.sales.manage_prospects"),
    hasPlatformPermission(tx, actor, "platform.sales.book_demos"),
    hasPlatformPermission(tx, actor, "platform.sales.manage_onboarding"),
    hasPlatformPermission(tx, actor, "platform.sales.analytics.view"),
    hasPlatformPermission(tx, actor, "platform.schools.create"),
  ]);

  return {
    canViewLeads: canViewLeads || canViewLeadsLegacy,
    canManageLeads: canManageLeads || canManageLeadsLegacy,
    canAssignAll,
    canViewProspects: canViewProspects || canManageProspects,
    canManageProspects,
    canBookDemos,
    canManageOnboarding,
    canViewAnalytics,
    canCreateSchools,
  };
}

export async function syncLeadNextFollowUpInTx(
  tx: Prisma.TransactionClient,
  leadId: string,
): Promise<Date | null> {
  const nextPending = await tx.salesFollowUpTask.findFirst({
    where: { leadId, status: "PENDING" },
    orderBy: { dueAt: "asc" },
    select: { dueAt: true },
  });
  const nextDue = nextPending?.dueAt ?? null;
  await tx.salesLead.update({
    where: { id: leadId },
    data: { followUpAt: nextDue },
  });
  await tx.salesProspect.updateMany({
    where: { leadId },
    data: { nextFollowUpAt: nextDue },
  });
  return nextDue;
}

/**
 * Persist a verified demo booking request into `SalesLead` and `SalesDemoRequest` CRM tables
 * with idempotency, separate consent logging, and outbox/audit trail entries without fabricating
 * confirmed meeting slots or dispatching live emails during unconfigured runtime.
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

      await assertNoDuplicatePublicLead(tx, input);
      const referralPartnerUserId = await resolvePublicPartnerReferral(tx, input.partnerReferralCode);

      const leadId = randomUUID();
      const referenceCode = generateSalesReferenceCode("INQ");
      const cleanNotes = input.notes ? sanitizeSalesText(input.notes) : null;
      const created = await tx.salesLead.create({
        data: {
          id: leadId,
          referenceCode,
          inquiryType:
            input.estimatedBranches > 1
              ? "SCHOOL_GROUP"
              : input.selectedPlanCode
                ? "PRICING_CONSULTATION"
                : input.selectedTemplateSlug
                  ? "TEMPLATE_INQUIRY"
                  : "DEMO_REQUEST",
          status: "DEMO_REQUESTED",
          contactName: sanitizeSalesText(input.contactName),
          email: input.email.toLowerCase(),
          phone: input.phone.trim(),
          contactRole: sanitizeSalesText(input.contactRole),
          schoolName: sanitizeSalesText(input.schoolName),
          city: sanitizeSalesText(input.city),
          stateProvince: sanitizeSalesText(input.stateProvince),
          schoolType: input.schoolType ? sanitizeSalesText(input.schoolType) : null,
          estimatedStudentCount: input.estimatedStudentCount ?? null,
          estimatedBranches: input.estimatedBranches,
          productInterests: input.productInterests,
          selectedPlanCode: input.selectedPlanCode ?? null,
          selectedTemplateSlug: input.selectedTemplateSlug ?? null,
          existingSoftware: input.existingSoftware ? sanitizeSalesText(input.existingSoftware) : null,
          preferredContactMethod: input.preferredContactMethod,
          preferredConsultationDate: preferredDate,
          notes: cleanNotes,
          leadSource: referralPartnerUserId ? "partner-referral" : input.leadSource,
          sourcePage: input.sourcePage,
          assignedToUserId: referralPartnerUserId,
          referralPartnerUserId,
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

      let demoRequestId: string | null = null;
      if (tx.salesDemoRequest) {
        demoRequestId = randomUUID();
        await tx.salesDemoRequest.create({
          data: {
            id: demoRequestId,
            referenceCode: generateSalesReferenceCode("DEM"),
            leadId: created.id,
            assignedToUserId: referralPartnerUserId,
            demoType: input.estimatedBranches > 1 ? "MULTI_BRANCH" : "PLATFORM_WALKTHROUGH",
            status: "PENDING_CONFIRMATION",
            requestedDate: preferredDate,
            timezone: "Asia/Kolkata",
            requirementsSummary: input.productInterests.join(", "),
            notes: cleanNotes,
          },
        });
      }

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
            demoRequestId,
            activityType: "STATUS_CHANGE",
            newStatus: "DEMO_REQUESTED",
            summary: `Consultation request submitted from ${input.sourcePage} (${input.leadSource}). Pending sales review.`,
          },
          {
            id: randomUUID(),
            leadId: created.id,
            demoRequestId,
            activityType: "NOTIFICATION_QUEUED",
            summary:
              "New demo request recorded for authorized platform sales team review (sandbox notification entry).",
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

      await assertNoDuplicatePublicLead(tx, input);
      const referralPartnerUserId = await resolvePublicPartnerReferral(tx, input.partnerReferralCode);

      const inquiryType =
        input.inquiryCategory === "school-group-inquiry"
          ? "SCHOOL_GROUP"
          : input.inquiryCategory === "pricing-consultation"
            ? "PRICING_CONSULTATION"
            : "CONTACT_INQUIRY";

      const leadId = randomUUID();
      const referenceCode = generateSalesReferenceCode("INQ");
      const created = await tx.salesLead.create({
        data: {
          id: leadId,
          referenceCode,
          inquiryType,
          status: "NEW",
          contactName: sanitizeSalesText(input.contactName),
          email: input.email.toLowerCase(),
          phone: input.phone.trim(),
          contactRole: sanitizeSalesText(input.contactRole),
          schoolName: sanitizeSalesText(input.schoolName),
          city: sanitizeSalesText(input.city),
          stateProvince: sanitizeSalesText(input.stateProvince),
          estimatedBranches: input.estimatedBranches,
          productInterests: [input.inquiryCategory],
          notes: sanitizeSalesText(input.message),
          leadSource: referralPartnerUserId ? "partner-referral" : `contact-${input.inquiryCategory}`,
          sourcePage: input.sourcePage,
          assignedToUserId: referralPartnerUserId,
          referralPartnerUserId,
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

export interface ListSalesLeadsFilters {
  q?: string;
  status?: string;
  city?: string;
  stateProvince?: string;
  leadSource?: string;
  followUp?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: string;
  sortDir?: string;
  handoff?: boolean;
  assignedToUserId?: string;
  page?: number;
  pageSize?: number;
}

export async function listSalesLeads(
  actor: VerifiedPlatformActor,
  filters: ListSalesLeadsFilters = {},
) {
  return platformTx(actor, async (tx) => {
    const perms = await resolveSalesPermissions(tx, actor);
    if (!perms.canViewLeads) {
      throw new SalesCrmError("Sales lead directory access is forbidden.", 403, "FORBIDDEN");
    }

    const canAssignAll = perms.canAssignAll;
    const rawPage = filters.page ?? 0;
    const rawPageSize = filters.pageSize ?? 25;
    if (!Number.isFinite(rawPage) || rawPage < 0 || !Number.isFinite(rawPageSize) || rawPageSize < 1) {
      throw new SalesCrmError("Invalid pagination parameters.", 400, "INVALID_INPUT");
    }
    const page = Math.floor(rawPage);
    const pageSize = Math.min(50, Math.max(1, Math.floor(rawPageSize)));

    const scopeWhere: Prisma.SalesLeadWhereInput = {};
    if (!canAssignAll) {
      // Sales representatives inspect solely leads assigned directly to them
      scopeWhere.assignedToUserId = actor.userId;
    } else if (filters.assignedToUserId === "unassigned") {
      scopeWhere.assignedToUserId = null;
    } else if (filters.assignedToUserId) {
      scopeWhere.assignedToUserId = assertValidUuid(filters.assignedToUserId, "assignee");
    }

    const where: Prisma.SalesLeadWhereInput = { ...scopeWhere };

    if (filters.status) {
      if (!salesLeadStatuses.includes(filters.status as SalesLeadStatusValue)) {
        throw new SalesCrmError("Invalid lead status filter.", 400, "INVALID_INPUT");
      }
      where.status = filters.status as SalesLeadStatusValue;
    }

    if (filters.handoff) {
      where.status = { in: ["PROPOSAL_SENT", "NEGOTIATION", "WON"] };
      where.onboarding = null;
    }
    if (filters.city?.trim()) {
      where.city = { contains: filters.city.trim(), mode: "insensitive" };
    }
    if (filters.stateProvince?.trim()) {
      where.stateProvince = { contains: filters.stateProvince.trim(), mode: "insensitive" };
    }
    if (filters.leadSource?.trim()) {
      where.leadSource = filters.leadSource.trim();
    }

    const { startOfToday, endOfToday } = salesDayBounds();

    if (filters.followUp === "overdue") {
      where.tasks = { some: { status: "PENDING", dueAt: { lt: startOfToday } } };
    } else if (filters.followUp === "today") {
      where.tasks = { some: { status: "PENDING", dueAt: { gte: startOfToday, lte: endOfToday } } };
    } else if (filters.followUp === "upcoming") {
      where.tasks = { some: { status: "PENDING", dueAt: { gt: endOfToday } } };
    } else if (filters.followUp === "none") {
      where.tasks = { none: { status: "PENDING" } };
    }

    if (filters.dateFrom || filters.dateTo) {
      const createdAtFilter: Prisma.DateTimeFilter = {};
      if (filters.dateFrom) {
        const parsedFrom = new Date(filters.dateFrom);
        if (Number.isNaN(parsedFrom.getTime())) {
          throw new SalesCrmError("Invalid dateFrom filter.", 400, "INVALID_INPUT");
        }
        createdAtFilter.gte = salesDayBounds(parsedFrom).startOfToday;
      }
      if (filters.dateTo) {
        const parsedTo = new Date(filters.dateTo);
        if (Number.isNaN(parsedTo.getTime())) {
          throw new SalesCrmError("Invalid dateTo filter.", 400, "INVALID_INPUT");
        }
        createdAtFilter.lte = salesDayBounds(parsedTo).endOfToday;
      }
      where.createdAt = createdAtFilter;
    }

    if (filters.q?.trim()) {
      const q = filters.q.trim();
      where.OR = [
        { schoolName: { contains: q, mode: "insensitive" } },
        { contactName: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { phone: { contains: q } },
        { referenceCode: { contains: q, mode: "insensitive" } },
        { city: { contains: q, mode: "insensitive" } },
      ];
    }

    const sortDir: Prisma.SortOrder = filters.sortDir === "asc" ? "asc" : "desc";
    let orderBy: Prisma.SalesLeadOrderByWithRelationInput = { createdAt: sortDir };
    switch (filters.sortBy) {
      case "schoolName":
        orderBy = { schoolName: sortDir };
        break;
      case "status":
        orderBy = { status: sortDir };
        break;
      case "followUpAt":
        orderBy = { followUpAt: sortDir };
        break;
      case "updatedAt":
        orderBy = { updatedAt: sortDir };
        break;
      default:
        orderBy = { createdAt: sortDir };
        break;
    }

    const [items, total] = await Promise.all([
      tx.salesLead.findMany({
        where,
        orderBy: [orderBy, { id: "asc" }],
        skip: page * pageSize,
        take: pageSize,
        omit: { idempotencyKey: true, referralPartnerUserId: true },
        include: {
          prospect: { select: { id: true, referenceCode: true, stage: true } },
          activities: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true, summary: true } },
          tasks: {
            where: { status: "PENDING" },
            orderBy: { dueAt: "asc" },
            take: 1,
            select: { id: true, title: true, dueAt: true, priority: true },
          },
          _count: { select: { demoRequests: true, tasks: true } },
        },
      }),
      tx.salesLead.count({ where }),
    ]);

    const scopedFacets =
      typeof tx.salesLead.groupBy === "function"
        ? await Promise.all([
            tx.salesLead.groupBy({
              by: ["leadSource"],
              where: scopeWhere,
              _count: { _all: true },
            }),
            tx.salesLead.groupBy({
              by: ["stateProvince"],
              where: scopeWhere,
              _count: { _all: true },
            }),
          ])
        : [[], []];

    return {
      items,
      total,
      page,
      pageSize,
      canAssignAll,
      canManage: perms.canManageLeads,
      canConvertProspect: perms.canManageLeads && perms.canManageProspects,
      facets: {
        sources: scopedFacets[0].map((r) => r.leadSource).sort(),
        states: scopedFacets[1].map((r) => r.stateProvince).sort(),
      },
    };
  });
}

export async function createSalesLead(actor: VerifiedPlatformActor, rawInput: unknown) {
  const parsed = leadCreateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new SalesCrmError(
      parsed.error.issues[0]?.message ?? "Invalid lead details.",
      400,
      "INVALID_INPUT",
    );
  }
  const input = parsed.data;

  return platformTx(actor, async (tx) => {
    const perms = await resolveSalesPermissions(tx, actor);
    if (!perms.canManageLeads) {
      throw new SalesCrmError("Creating sales leads is forbidden.", 403, "FORBIDDEN");
    }

    if (input.assignedToUserId && input.assignedToUserId !== actor.userId && !perms.canAssignAll) {
      throw new SalesCrmError(
        "Assigning leads to another representative requires platform.sales.leads.assign permission.",
        403,
        "FORBIDDEN",
      );
    }

    if (input.draftId && input.draftOwner !== actor.userId) {
      throw new SalesCrmError("Sign in with the account that saved this draft.", 403, "FORBIDDEN");
    }
    const idempotencyKey = input.draftId ? "partner:" + actor.userId + ":" + input.draftId : null;
    if (idempotencyKey) {
      await tx.$queryRaw`SELECT 1 AS acquired FROM pg_advisory_xact_lock(hashtextextended(${idempotencyKey}, 0))`;
      const existing = await tx.salesLead.findUnique({ where: { idempotencyKey } });
      if (existing) {
        if (existing.assignedToUserId !== actor.userId || existing.phone !== input.phone.trim() ||
            existing.schoolName !== sanitizeSalesText(input.schoolName) || existing.city !== sanitizeSalesText(input.city)) {
          throw new SalesCrmError("Draft already submitted. Review your leads.", 409, "CONFLICT");
        }
        return existing;
      }
    }
    const normalizedEmail = input.email.trim() ? input.email.trim().toLowerCase() : null;
    const cleanSchool = sanitizeSalesText(input.schoolName);
    const cleanCity = sanitizeSalesText(input.city);
    const normalizedPhone = input.phone.replace(/\D/g, "");
    const normalizedSchool = cleanSchool.normalize("NFKC").trim().toLocaleLowerCase("en");
    const normalizedCity = cleanCity.normalize("NFKC").trim().toLocaleLowerCase("en");
    const duplicateKeys = [
      ...(normalizedEmail ? [`email:${normalizedEmail}`] : []),
      `phone:${normalizedPhone}`,
      `school:${normalizedSchool}:${normalizedCity}`,
    ].sort();
    for (const key of duplicateKeys) {
      await tx.$queryRaw`SELECT 1 AS acquired FROM pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
    }

    const duplicateConditions: Prisma.SalesLeadWhereInput[] = [
      {
        schoolName: { equals: cleanSchool, mode: "insensitive" },
        city: { equals: cleanCity, mode: "insensitive" },
        status: { not: "LOST" },
      },
    ];
    if (normalizedEmail) duplicateConditions.push({ email: normalizedEmail, status: { not: "LOST" } });
    const existingDuplicate = await tx.salesLead.findFirst({
      where: {
        OR: duplicateConditions,
      },
      select: { id: true },
    });
    const [duplicatePhone] = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM sales_leads
      WHERE status <> 'LOST'::"SalesLeadStatus"
        AND regexp_replace(phone, '[^0-9]', '', 'g') = ${normalizedPhone}
      LIMIT 1
    `;

    if (existingDuplicate || duplicatePhone) {
      throw new SalesCrmError(
        "An active school lead with a matching contact or school record already exists. Ask Admin to review a possible duplicate.",
        409,
        "CONFLICT",
      );
    }

    const assignedToUserId =
      perms.canAssignAll && input.assignedToUserId ? input.assignedToUserId : actor.userId;

    const leadId = randomUUID();
    const created = await tx.salesLead.create({
      data: {
        id: leadId,
        referenceCode: generateSalesReferenceCode("INQ"),
        inquiryType: input.inquiryType,
        idempotencyKey,
        followUpAt: input.followUpDueAt ? new Date(input.followUpDueAt) : null,
        status: "ASSIGNED",
        contactName: input.contactName.trim() ? sanitizeSalesText(input.contactName) : null,
        email: normalizedEmail,
        phone: input.phone.trim(),
        contactRole: input.contactRole.trim() ? sanitizeSalesText(input.contactRole) : null,
        schoolName: cleanSchool,
        city: cleanCity,
        stateProvince: input.stateProvince.trim() ? sanitizeSalesText(input.stateProvince) : null,
        schoolType: input.schoolType ? sanitizeSalesText(input.schoolType) : null,
        estimatedStudentCount: input.estimatedStudentCount ?? null,
        estimatedBranches: input.estimatedBranches,
        productInterests: input.productInterests,
        selectedPlanCode: input.selectedPlanCode ?? null,
        selectedTemplateSlug: input.selectedTemplateSlug ?? null,
        existingSoftware: input.existingSoftware ? sanitizeSalesText(input.existingSoftware) : null,
        preferredContactMethod: input.preferredContactMethod,
        leadSource: sanitizeSalesText(input.leadSource),
        sourcePage: perms.canAssignAll ? "/admin/sales/leads" : "/partner/leads",
        notes: input.notes ? sanitizeSalesText(input.notes) : null,
        assignedToUserId,
        referralPartnerUserId: perms.canAssignAll ? null : actor.userId,
        privacyNoticeAccepted: true,
        promotionalConsent: false,
      },
    });

    if (input.followUpDueAt) {
      await tx.salesFollowUpTask.create({ data: {
        id: randomUUID(), leadId: created.id, assignedToUserId, title: "First call",
        followUpType: "CALL", status: "PENDING", priority: "MEDIUM", dueAt: new Date(input.followUpDueAt),
      } });
    }
    await tx.salesLeadActivity.create({
      data: {
        id: randomUUID(),
        leadId: created.id,
        actorUserId: actor.userId,
        activityType: "LEAD_CREATED",
        newStatus: "ASSIGNED",
        summary: `Lead created in Sales Executive workspace (${created.leadSource}).`,
      },
    });

    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "sales.lead.created",
        entityType: "SalesLead",
        entityId: created.id,
        metadata: { inquiryType: created.inquiryType, leadSource: created.leadSource },
      },
    );

    return created;
  });
}

export async function getSalesLeadDetail(actor: VerifiedPlatformActor, leadIdInput: string) {
  const leadId = assertValidUuid(leadIdInput, "lead");
  return platformTx(actor, async (tx) => {
    const perms = await resolveSalesPermissions(tx, actor);
    if (!perms.canViewLeads) {
      throw new SalesCrmError("Forbidden", 403, "FORBIDDEN");
    }

    const lead = await tx.salesLead.findUnique({
      where: { id: leadId },
      include: {
        activities: { orderBy: { createdAt: "desc" }, take: 50 },
        tasks: { orderBy: { dueAt: "asc" }, take: 30 },
        consents: true,
        prospect: {
          select: {
            id: true,
            referenceCode: true,
            stage: true,
            convertedAt: true,
            targetTimeline: true,
          },
        },
        demoRequests: {
          orderBy: { createdAt: "desc" },
          take: 20,
        },
        onboarding: {
          select: {
            id: true,
            referenceCode: true,
            stage: true,
            responsibleDepartment: true,
            updatedAt: true,
          },
        },
      },
    });
    if (!lead) throw new SalesCrmError("Lead not found", 404, "NOT_FOUND");
    if (!perms.canAssignAll && lead.assignedToUserId !== actor.userId) {
      throw new SalesCrmError("You can inspect only leads assigned directly to you.", 403, "FORBIDDEN");
    }

    return {
      lead,
      canAssignAll: perms.canAssignAll,
      canManage: perms.canManageLeads,
      canConvertProspect: perms.canManageLeads && perms.canManageProspects,
      canBookDemo: perms.canBookDemos,
      canManageOnboarding: perms.canManageOnboarding,
    };
  });
}

export async function assignSalesLead(
  actor: VerifiedPlatformActor,
  leadIdInput: string,
  rawInput: unknown,
) {
  const leadId = assertValidUuid(leadIdInput, "lead");
  const parsed = leadAssignSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new SalesCrmError("Invalid assignment request.", 400, "INVALID_INPUT");
  }
  return platformTx(actor, async (tx) => {
    const canAssign = await hasPlatformPermission(tx, actor, "platform.sales.leads.assign");
    if (!canAssign) {
      throw new SalesCrmError(
        "Lead assignment requires platform.sales.leads.assign permission.",
        403,
        "FORBIDDEN",
      );
    }

    await tx.$queryRaw`SELECT id FROM sales_leads WHERE id = ${leadId}::uuid FOR UPDATE`;
    const lead = await tx.salesLead.findUnique({ where: { id: leadId } });
    if (!lead) throw new SalesCrmError("Lead not found", 404, "NOT_FOUND");

    if (lead.assignedToUserId === parsed.data.assignedToUserId.toLowerCase() ||
      (parsed.data.previousAssignee !== undefined && parsed.data.previousAssignee !== lead.assignedToUserId)) {
      throw new SalesCrmError("Assignment has changed or is already in place. Refresh this lead.", 409, "CONFLICT");
    }
    const assignee = await tx.platformMembership.findFirst({
      where: { userId: parsed.data.assignedToUserId, status: "ACTIVE", user: { status: "ACTIVE" } },
      select: { id: true, userId: true },
    });
    if (!assignee) {
      throw new SalesCrmError(
        "Target assignee does not hold an active platform membership.",
        400,
        "INVALID_INPUT",
      );
    }
    const [isPartner] = await tx.$queryRaw<Array<{ value: boolean }>>`SELECT EXISTS (
      SELECT 1 FROM platform_memberships m JOIN platform_role_assignments a ON a.membership_id = m.id
      JOIN sales_partner_profiles p ON p.user_id=m.user_id AND p.status='ACTIVE'
      JOIN roles r ON r.id = a.role_id WHERE m.user_id = ${assignee.userId}::uuid AND m.status = 'ACTIVE'
        AND a.status = 'ACTIVE' AND a.starts_at <= CURRENT_TIMESTAMP AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
        AND r.context = 'PLATFORM' AND r.key = 'SALES_EXECUTIVE' AND r.is_system AND r.is_active AND r.archived_at IS NULL
    ) AS value`;

    if (!isPartner?.value) throw new SalesCrmError("Choose an active Sales Partner.",400,"INVALID_INPUT");
    const nextStatus: SalesLeadStatusValue =
      lead.status === "NEW" || lead.status === "DEMO_REQUESTED" ? "ASSIGNED" : lead.status;

    const updated = await tx.salesLead.update({
      where: { id: lead.id },
      data: {
        assignedToUserId: assignee.userId,
        status: nextStatus,
        referralPartnerUserId: lead.referralPartnerUserId ?? (isPartner?.value ? assignee.userId : null),
      },
    });

    await tx.salesProspect.updateMany({
      where: { leadId: lead.id },
      data: { assignedToUserId: assignee.userId },
    });
    await tx.salesDemoRequest.updateMany({
      where: { leadId: lead.id },
      data: { assignedToUserId: assignee.userId },
    });
    await tx.salesFollowUpTask.updateMany({
      where: { leadId: lead.id, status: "PENDING" },
      data: { assignedToUserId: assignee.userId },
    });
    await tx.salesSchoolOnboarding.updateMany({
      where: { leadId: lead.id },
      data: { assignedToUserId: assignee.userId },
    });

    await tx.salesLeadActivity.create({
      data: {
        id: randomUUID(),
        leadId: lead.id,
        actorUserId: actor.userId,
        activityType: "ASSIGNMENT",
        previousStatus: lead.status,
        newStatus: nextStatus,
        summary: parsed.data.note
          ? sanitizeSalesText(parsed.data.note)
          : `Lead assigned to representative ${assignee.userId}.`,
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
  leadIdInput: string,
  rawInput: unknown,
) {
  const leadId = assertValidUuid(leadIdInput, "lead");
  const parsed = leadUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new SalesCrmError(
      parsed.error.issues[0]?.message ?? "Invalid lead workflow payload.",
      400,
      "INVALID_INPUT",
    );
  }
  const input = parsed.data;

  return platformTx(actor, async (tx) => {
    const perms = await resolveSalesPermissions(tx, actor);
    if (!perms.canManageLeads) {
      throw new SalesCrmError("Updating sales leads is forbidden.", 403, "FORBIDDEN");
    }

    await tx.$queryRaw`SELECT id FROM sales_leads WHERE id = ${leadId}::uuid FOR UPDATE`;
    const lead = await tx.salesLead.findUnique({ where: { id: leadId } });
    if (!lead) throw new SalesCrmError("Lead not found", 404, "NOT_FOUND");
    if (!perms.canAssignAll && lead.assignedToUserId !== actor.userId) {
      throw new SalesCrmError("You can modify only leads assigned to you.", 403, "FORBIDDEN");
    }
    if (input.email !== undefined && !input.email.trim()) {
      const existingProspect = await tx.salesProspect.findUnique({ where: { leadId: lead.id }, select: { id: true } });
      if (existingProspect) throw new SalesCrmError("A converted prospect must keep its verified contact email.", 409, "CONFLICT");
    }

    if (input.expectedStatus && input.expectedStatus !== lead.status) {
      throw new SalesCrmError("This lead changed. Refresh the pipeline and try again.", 409, "CONFLICT");
    }
    const nextStatus = input.status ?? lead.status;
    if (nextStatus === "LOST" && lead.status !== "LOST" && !input.lostReason?.trim()) {
      throw new SalesCrmError("Enter a reason for losing the deal.", 400, "INVALID_INPUT");
    }
    if (!!input.followUpDueAt !== !!input.followUpTitle?.trim()) {
      throw new SalesCrmError("Enter both the follow-up title and time.", 400, "INVALID_INPUT");
    }
    try {
      assertValidSalesTransition(lead.status, nextStatus);
    } catch (err) {
      throw new SalesCrmError((err as Error).message, 409, "CONFLICT");
    }

    if (input.followUpDueAt && Number.isNaN(Date.parse(input.followUpDueAt))) {
      throw new SalesCrmError("Follow-up date is invalid.", 400, "INVALID_INPUT");
    }
    const followUpDue = input.followUpDueAt ? new Date(input.followUpDueAt) : null;

    const updated = await tx.salesLead.update({
      where: { id: lead.id, status: lead.status, assignedToUserId: lead.assignedToUserId },
      data: {
        status: nextStatus,
        lostReason:
          nextStatus === "LOST"
            ? input.lostReason
              ? sanitizeSalesText(input.lostReason)
              : lead.lostReason
            : null,
        followUpAt: followUpDue ?? lead.followUpAt,
        ...(input.contactName !== undefined ? { contactName: sanitizeSalesText(input.contactName) } : {}),
        ...(input.email !== undefined ? { email: input.email.trim() ? input.email.trim().toLowerCase() : null } : {}),
        ...(input.phone !== undefined ? { phone: input.phone.trim() } : {}),
        ...(input.contactRole !== undefined ? { contactRole: sanitizeSalesText(input.contactRole) } : {}),
        ...(input.city !== undefined ? { city: sanitizeSalesText(input.city) } : {}),
        ...(input.stateProvince !== undefined
          ? { stateProvince: sanitizeSalesText(input.stateProvince) }
          : {}),
        ...(input.schoolType !== undefined
          ? { schoolType: input.schoolType ? sanitizeSalesText(input.schoolType) : null }
          : {}),
        ...(input.estimatedStudentCount !== undefined
          ? { estimatedStudentCount: input.estimatedStudentCount }
          : {}),
        ...(input.estimatedBranches !== undefined
          ? { estimatedBranches: input.estimatedBranches }
          : {}),
        ...(input.productInterests !== undefined ? { productInterests: input.productInterests } : {}),
        ...(input.selectedPlanCode !== undefined ? { selectedPlanCode: input.selectedPlanCode } : {}),
        ...(input.selectedTemplateSlug !== undefined
          ? { selectedTemplateSlug: input.selectedTemplateSlug }
          : {}),
        ...(input.existingSoftware !== undefined
          ? {
              existingSoftware: input.existingSoftware
                ? sanitizeSalesText(input.existingSoftware)
                : null,
            }
          : {}),
        ...(input.preferredContactMethod !== undefined
          ? { preferredContactMethod: input.preferredContactMethod }
          : {}),
        ...(input.notes !== undefined
          ? { notes: input.notes ? sanitizeSalesText(input.notes) : null }
          : {}),
      },
    });

    if (salesProspectStages.includes(nextStatus as SalesProspectStageValue)) {
      await tx.salesProspect.updateMany({
        where: { leadId: lead.id },
        data: {
          stage: nextStatus as SalesProspectStageValue,
          lastInteractionAt: new Date(),
          ...(typeof updated.contactName === "string" ? { contactName: updated.contactName } : {}),
          ...(input.email?.trim() ? { contactEmail: input.email.trim().toLowerCase() } : {}),
          ...(input.phone !== undefined ? { contactPhone: updated.phone } : {}),
          ...(input.estimatedStudentCount !== undefined
            ? { estimatedStudentCount: updated.estimatedStudentCount }
            : {}),
          ...(input.estimatedBranches !== undefined
            ? { estimatedBranches: updated.estimatedBranches }
            : {}),
          ...(input.productInterests !== undefined
            ? { productInterests: updated.productInterests }
            : {}),
          ...(input.selectedPlanCode !== undefined
            ? { selectedPlanCode: updated.selectedPlanCode }
            : {}),
          ...(input.selectedTemplateSlug !== undefined
            ? { selectedTemplateSlug: updated.selectedTemplateSlug }
            : {}),
        },
      });
    }

    if (input.status || input.note) {
      await tx.salesLeadActivity.create({
        data: {
          id: randomUUID(),
          leadId: lead.id,
          actorUserId: actor.userId,
          activityType: input.status ? "STATUS_CHANGE" : "NOTE",
          previousStatus: lead.status,
          newStatus: nextStatus,
          summary: input.note
            ? sanitizeSalesText(input.note)
            : `Pipeline status updated to ${nextStatus}.`,
          nextFollowUpAt: followUpDue,
        },
      });
    } else {
      await tx.salesLeadActivity.create({
        data: {
          id: randomUUID(),
          leadId: lead.id,
          actorUserId: actor.userId,
          activityType: "LEAD_UPDATED",
          summary: "Lead qualification and contact information updated.",
        },
      });
    }

    if (input.followUpTitle && followUpDue) {
      await tx.salesFollowUpTask.create({
        data: {
          id: randomUUID(),
          leadId: lead.id,
          assignedToUserId: lead.assignedToUserId ?? actor.userId,
          title: sanitizeSalesText(input.followUpTitle),
          followUpType: input.followUpType ?? "CALL",
          priority: input.followUpPriority ?? "MEDIUM",
          status: "PENDING",
          dueAt: followUpDue,
        },
      });
      await syncLeadNextFollowUpInTx(tx, lead.id);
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
