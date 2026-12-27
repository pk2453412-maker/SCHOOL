import "server-only";
import { salesDay, salesDayBounds } from "@/features/sales/sales-time";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@arclivo/database/client";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import {
  assertValidDemoTransition,
  assertValidProspectTransition,
  assertValidSalesOnboardingTransition,
  assertValidSalesTransition,
  demoCreateSchema,
  demoUpdateSchema,
  followUpCreateSchema,
  followUpUpdateSchema,
  onboardingChecklistSchema,
  onboardingCreateSchema,
  onboardingRequirementsSchema,
  onboardingUpdateSchema,
  prospectConvertSchema,
  prospectUpdateSchema,
  salesAnalyticsQuerySchema,
  salesDemoStatuses,
  salesDemoTypes,
  salesOnboardingStages,
  salesProspectStages,
  sanitizeSalesText,
  type SalesDemoStatusValue,
  type SalesLeadStatusValue,
  type SalesOnboardingStageValue,
  type SalesProspectStageValue,
} from "./marketing-schemas";
import {
  assertValidUuid,
  generateSalesReferenceCode,
  platformTx,
  resolveSalesPermissions,
  SalesCrmError,
  syncLeadNextFollowUpInTx,
} from "./sales-crm.service";

function parseOptionalDate(raw: string | null | undefined, label: string): Date | null {
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new SalesCrmError(`Invalid ${label} date.`, 400, "INVALID_INPUT");
  }
  return parsed;
}

function departmentForOnboardingStage(stage: SalesOnboardingStageValue): string {
  switch (stage) {
    case "REQUIREMENTS_RECORDED":
    case "SCHOOL_INFO_COLLECTED":
      return "SALES";
    case "ADMINISTRATIVE_REVIEW":
    case "PROVISIONING_PENDING":
    case "SCHOOL_CONFIGURATION":
      return "PLATFORM_OPERATIONS";
    case "WEBSITE_PREPARATION":
      return "WEBSITE_TEAM";
    case "TRAINING":
    case "IMPLEMENTATION_COMPLETED":
      return "IMPLEMENTATION_TRAINING";
  }
}

/* -------------------------------------------------------------------------- */
/*                                 DASHBOARD                                  */
/* -------------------------------------------------------------------------- */

export async function getSalesDashboardData(actor: VerifiedPlatformActor) {
  return platformTx(actor, async (tx) => {
    const perms = await resolveSalesPermissions(tx, actor);
    if (!perms.canViewLeads) {
      throw new SalesCrmError("Sales workspace access is forbidden.", 403, "FORBIDDEN");
    }

    const canAssignAll = perms.canAssignAll;
    const assignedScope = canAssignAll ? {} : { assignedToUserId: actor.userId };
    const leadScope: Prisma.SalesLeadWhereInput = assignedScope;
    const relatedScope = canAssignAll ? {} : { ...assignedScope, lead: assignedScope };
    const taskScope: Prisma.SalesFollowUpTaskWhereInput = canAssignAll ? {} : { ...assignedScope, lead: assignedScope };

    const now = new Date();
    const { startOfToday, endOfToday } = salesDayBounds(now);
    const fourteenDaysAgo = new Date(startOfToday.getTime() - 13 * 86400000);

    const [
      leadStatusGroups,
      recentLeads,
      pendingFollowUpCount,
      overdueFollowUpCount,
      todayFollowUpCount,
      completedFollowUpCount,
      todayFollowUps,
      overdueFollowUpsList,
      prospectCount,
      recentProspects,
      demoStatusGroups,
      upcomingDemos,
      onboardingCount,
      activeOnboardings,
      recentLeadDates,
    ] = await Promise.all([
      tx.salesLead.groupBy({ by: ["status"], where: leadScope, _count: { _all: true } }),
      tx.salesLead.findMany({
        where: leadScope,
        orderBy: { updatedAt: "desc" },
        take: 6,
        select: {
          id: true,
          referenceCode: true,
          schoolName: true,
          contactName: true,
          city: true,
          stateProvince: true,
          status: true,
          leadSource: true,
          followUpAt: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      tx.salesFollowUpTask.count({ where: { ...taskScope, status: "PENDING" } }),
      tx.salesFollowUpTask.count({
        where: { ...taskScope, status: "PENDING", dueAt: { lt: startOfToday } },
      }),
      tx.salesFollowUpTask.count({
        where: { ...taskScope, status: "PENDING", dueAt: { gte: startOfToday, lte: endOfToday } },
      }),
      tx.salesFollowUpTask.count({ where: { ...taskScope, status: "COMPLETED" } }),
      tx.salesFollowUpTask.findMany({
        where: { ...taskScope, status: "PENDING", dueAt: { gte: startOfToday, lte: endOfToday } },
        orderBy: { dueAt: "asc" },
        take: 6,
        include: {
          lead: { select: { id: true, schoolName: true, contactName: true, phone: true, referenceCode: true } },
        },
      }),
      tx.salesFollowUpTask.findMany({
        where: { ...taskScope, status: "PENDING", dueAt: { lt: startOfToday } },
        orderBy: { dueAt: "asc" },
        take: 5,
        include: {
          lead: { select: { id: true, schoolName: true, contactName: true, phone: true, referenceCode: true } },
        },
      }),
      perms.canViewProspects
        ? tx.salesProspect.count({ where: relatedScope })
        : Promise.resolve(0),
      perms.canViewProspects
        ? tx.salesProspect.findMany({
            where: relatedScope,
            orderBy: { updatedAt: "desc" },
            take: 5,
            select: {
              id: true,
              referenceCode: true,
              schoolName: true,
              contactName: true,
              stage: true,
              nextFollowUpAt: true,
              updatedAt: true,
            },
          })
        : Promise.resolve([]),
      perms.canBookDemos
        ? tx.salesDemoRequest.groupBy({ by: ["status"], where: relatedScope, _count: { _all: true } })
        : Promise.resolve([] as Array<{ status: SalesDemoStatusValue; _count: { _all: number } }>),
      perms.canBookDemos
        ? tx.salesDemoRequest.findMany({
            where: {
              ...relatedScope,
              status: { in: ["REQUESTED", "PENDING_CONFIRMATION", "CONFIRMED", "RESCHEDULED"] },
            },
            orderBy: [{ confirmedAt: "asc" }, { requestedDate: "asc" }, { createdAt: "desc" }],
            take: 6,
            include: {
              lead: { select: { id: true, schoolName: true, contactName: true, city: true } },
            },
          })
        : Promise.resolve([]),
      perms.canManageOnboarding
        ? tx.salesSchoolOnboarding.count({
            where: {
              ...relatedScope,
              stage: { not: "IMPLEMENTATION_COMPLETED" },
            },
          })
        : Promise.resolve(0),
      perms.canManageOnboarding
        ? tx.salesSchoolOnboarding.findMany({
            where: relatedScope,
            orderBy: { updatedAt: "desc" },
            take: 5,
            select: {
              id: true,
              referenceCode: true,
              schoolName: true,
              stage: true,
              responsibleDepartment: true,
              updatedAt: true,
            },
          })
        : Promise.resolve([]),
      tx.salesLead.findMany({
        where: { ...leadScope, createdAt: { gte: fourteenDaysAgo } },
        select: { createdAt: true },
        orderBy: { createdAt: "asc" },
      }),
    ]);

    const statusMap = new Map(leadStatusGroups.map((r) => [r.status, r._count._all]));
    const totalAssignedLeads = leadStatusGroups.reduce((sum, r) => sum + r._count._all, 0);
    const demoMap = new Map(demoStatusGroups.map((r) => [r.status, r._count?._all ?? 0]));
    const upcomingDemosCount =
      (demoMap.get("REQUESTED") ?? 0) +
      (demoMap.get("PENDING_CONFIRMATION") ?? 0) +
      (demoMap.get("CONFIRMED") ?? 0) +
      (demoMap.get("RESCHEDULED") ?? 0);

    const activityByDay = new Map<string, number>();
    for (let i = 13; i >= 0; i -= 1) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      activityByDay.set(salesDay(d), 0);
    }
    for (const row of recentLeadDates) {
      const key = salesDay(row.createdAt);
      if (activityByDay.has(key)) {
        activityByDay.set(key, (activityByDay.get(key) ?? 0) + 1);
      }
    }

    return {
      access: {
        canAssignAll,
        canManageLeads: perms.canManageLeads,
        canViewProspects: perms.canViewProspects,
        canManageProspects: perms.canManageProspects,
        canBookDemos: perms.canBookDemos,
        canManageOnboarding: perms.canManageOnboarding,
        canViewAnalytics: perms.canViewAnalytics,
      },
      metrics: {
        totalAssignedLeads,
        newLeads: (statusMap.get("NEW") ?? 0) + (statusMap.get("ASSIGNED") ?? 0),
        contactedLeads: statusMap.get("CONTACTED") ?? 0,
        qualifiedProspects: prospectCount,
        upcomingDemos: upcomingDemosCount,
        pendingDemoRequests:
          (demoMap.get("REQUESTED") ?? 0) + (demoMap.get("PENDING_CONFIRMATION") ?? 0),
        pendingFollowUps: pendingFollowUpCount,
        overdueFollowUps: overdueFollowUpCount,
        todayFollowUps: todayFollowUpCount,
        completedFollowUps: completedFollowUpCount,
        schoolsConverted: statusMap.get("WON") ?? 0,
        schoolsInOnboarding: onboardingCount,
      },
      charts: {
        leadActivityOverTime: Array.from(activityByDay.entries()).map(([date, count]) => ({
          date: date.slice(5),
          leads: count,
        })),
        stageDistribution: leadStatusGroups
          .map((row) => ({ name: row.status.replaceAll("_", " "), value: row._count._all }))
          .filter((row) => row.value > 0),
        demoActivity: demoStatusGroups
          .map((row) => ({ status: row.status.replaceAll("_", " "), count: row._count?._all ?? 0 }))
          .filter((row) => row.count > 0),
        followUpSummary: [
          { status: "Overdue", count: overdueFollowUpCount },
          { status: "Today", count: todayFollowUpCount },
          {
            status: "Upcoming",
            count: Math.max(0, pendingFollowUpCount - overdueFollowUpCount - todayFollowUpCount),
          },
          { status: "Completed", count: completedFollowUpCount },
        ].filter((row) => row.count > 0),
      },
      lists: {
        recentLeads,
        todayFollowUps,
        overdueFollowUps: overdueFollowUpsList,
        upcomingDemos,
        recentProspects,
        activeOnboardings,
      },
    };
  });
}

/* -------------------------------------------------------------------------- */
/*                                 PROSPECTS                                  */
/* -------------------------------------------------------------------------- */

export async function convertLeadToProspect(
  actor: VerifiedPlatformActor,
  leadIdInput: string,
  rawInput: unknown = {},
) {
  const leadId = assertValidUuid(leadIdInput, "lead");
  const parsed = prospectConvertSchema.safeParse(rawInput ?? {});
  if (!parsed.success) {
    throw new SalesCrmError(
      parsed.error.issues[0]?.message ?? "Invalid conversion payload.",
      400,
      "INVALID_INPUT",
    );
  }
  const input = parsed.data;

  return platformTx(actor, async (tx) => {
    const perms = await resolveSalesPermissions(tx, actor);
    if (!perms.canManageLeads || !perms.canManageProspects) {
      throw new SalesCrmError(
        "Converting leads to prospects requires sales lead and prospect management permissions.",
        403,
        "FORBIDDEN",
      );
    }

    const lead = await tx.salesLead.findUnique({
      where: { id: leadId },
      include: { prospect: { select: { id: true } } },
    });
    if (!lead) throw new SalesCrmError("Lead not found.", 404, "NOT_FOUND");
    if (!perms.canAssignAll && lead.assignedToUserId !== actor.userId) {
      throw new SalesCrmError("You can convert only leads assigned to you.", 403, "FORBIDDEN");
    }
    if (lead.prospect) {
      throw new SalesCrmError(
        "This lead has already been converted to a prospect.",
        409,
        "CONFLICT",
      );
    }
    if (lead.status === "LOST") {
      throw new SalesCrmError(
        "A lost lead must be reopened to CONTACTED or QUALIFIED before conversion.",
        409,
        "CONFLICT",
      );
    }
    if (!lead.contactName || !lead.email) {
      throw new SalesCrmError("Add a contact name and email before converting this school into a prospect.", 409, "CONFLICT");
    }

    const targetStage: SalesProspectStageValue = salesProspectStages.includes(
      lead.status as SalesProspectStageValue,
    )
      ? (lead.status as SalesProspectStageValue)
      : "QUALIFIED";

    const nextLeadStatus: SalesLeadStatusValue = salesProspectStages.includes(
      lead.status as SalesProspectStageValue,
    )
      ? lead.status
      : "QUALIFIED";

    if (lead.status !== nextLeadStatus) {
      assertValidSalesTransition(lead.status, nextLeadStatus);
      await tx.salesLead.update({
        where: { id: lead.id },
        data: { status: nextLeadStatus },
      });
    }

    const prospectId = randomUUID();
    const prospect = await tx.salesProspect.create({
      data: {
        id: prospectId,
        referenceCode: generateSalesReferenceCode("PRS"),
        leadId: lead.id,
        stage: targetStage,
        schoolName: lead.schoolName,
        contactName: lead.contactName,
        contactEmail: lead.email,
        contactPhone: lead.phone,
        requirementsSummary: input.requirementsSummary
          ? sanitizeSalesText(input.requirementsSummary)
          : lead.notes ?? lead.productInterests.join(", "),
        productInterests: lead.productInterests,
        estimatedStudentCount: lead.estimatedStudentCount,
        estimatedBranches: lead.estimatedBranches,
        selectedPlanCode: lead.selectedPlanCode,
        selectedTemplateSlug: lead.selectedTemplateSlug,
        targetTimeline: input.targetTimeline ? sanitizeSalesText(input.targetTimeline) : null,
        notes: input.notes ? sanitizeSalesText(input.notes) : lead.notes,
        assignedToUserId: lead.assignedToUserId ?? actor.userId,
        lastInteractionAt: new Date(),
        nextFollowUpAt: lead.followUpAt,
        convertedByUserId: actor.userId,
      },
    });

    await tx.salesDemoRequest.updateMany({
      where: { leadId: lead.id, prospectId: null },
      data: { prospectId: prospect.id },
    });
    await tx.salesFollowUpTask.updateMany({
      where: { leadId: lead.id, prospectId: null },
      data: { prospectId: prospect.id },
    });

    await tx.salesLeadActivity.create({
      data: {
        id: randomUUID(),
        leadId: lead.id,
        prospectId: prospect.id,
        actorUserId: actor.userId,
        activityType: "PROSPECT_CREATED",
        previousStatus: lead.status,
        newStatus: nextLeadStatus,
        summary: `Lead converted to qualified prospect (${prospect.referenceCode}).`,
      },
    });

    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "sales.prospect.converted",
        entityType: "SalesProspect",
        entityId: prospect.id,
        metadata: { leadId: lead.id, stage: prospect.stage },
      },
    );

    return prospect;
  });
}

export async function listSalesProspects(
  actor: VerifiedPlatformActor,
  filters: {
    q?: string;
    stage?: string;
    sortBy?: string;
    sortDir?: string;
    page?: number;
    pageSize?: number;
  } = {},
) {
  return platformTx(actor, async (tx) => {
    const perms = await resolveSalesPermissions(tx, actor);
    if (!perms.canViewProspects) {
      throw new SalesCrmError("Prospect workspace access is forbidden.", 403, "FORBIDDEN");
    }

    const page = Math.max(0, Math.floor(filters.page ?? 0));
    const pageSize = Math.min(50, Math.max(1, Math.floor(filters.pageSize ?? 25)));
    const scopeWhere: Prisma.SalesProspectWhereInput = perms.canAssignAll
      ? {}
      : { assignedToUserId: actor.userId, lead: { assignedToUserId: actor.userId } };
    const where: Prisma.SalesProspectWhereInput = { ...scopeWhere };

    if (filters.stage) {
      if (!salesProspectStages.includes(filters.stage as SalesProspectStageValue)) {
        throw new SalesCrmError("Invalid prospect stage filter.", 400, "INVALID_INPUT");
      }
      where.stage = filters.stage as SalesProspectStageValue;
    }

    if (filters.q?.trim()) {
      const q = filters.q.trim();
      where.OR = [
        { schoolName: { contains: q, mode: "insensitive" } },
        { contactName: { contains: q, mode: "insensitive" } },
        { contactEmail: { contains: q, mode: "insensitive" } },
        { referenceCode: { contains: q, mode: "insensitive" } },
      ];
    }

    const sortDir: Prisma.SortOrder = filters.sortDir === "asc" ? "asc" : "desc";
    let orderBy: Prisma.SalesProspectOrderByWithRelationInput = { updatedAt: sortDir };
    if (filters.sortBy === "schoolName") orderBy = { schoolName: sortDir };
    else if (filters.sortBy === "nextFollowUpAt") orderBy = { nextFollowUpAt: sortDir };
    else if (filters.sortBy === "convertedAt") orderBy = { convertedAt: sortDir };

    const [items, total, stageCounts] = await Promise.all([
      tx.salesProspect.findMany({
        where,
        orderBy,
        skip: page * pageSize,
        take: pageSize,
        include: {
          lead: {
            select: { id: true, referenceCode: true, city: true, stateProvince: true, status: true },
          },
          demoRequests: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { id: true, status: true, confirmedAt: true, requestedDate: true },
          },
          onboarding: {
            select: { id: true, referenceCode: true, stage: true },
          },
        },
      }),
      tx.salesProspect.count({ where }),
      tx.salesProspect.groupBy({ by: ["stage"], where: scopeWhere, _count: { _all: true } }),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
      canManage: perms.canManageProspects,
      canManageOnboarding: perms.canManageOnboarding,
      stageCounts: stageCounts.map((s) => ({ stage: s.stage, count: s._count._all })),
    };
  });
}

export async function getSalesProspectDetail(
  actor: VerifiedPlatformActor,
  prospectIdInput: string,
) {
  const prospectId = assertValidUuid(prospectIdInput, "prospect");
  return platformTx(actor, async (tx) => {
    const perms = await resolveSalesPermissions(tx, actor);
    if (!perms.canViewProspects) {
      throw new SalesCrmError("Prospect access is forbidden.", 403, "FORBIDDEN");
    }

    const prospect = await tx.salesProspect.findUnique({
      where: { id: prospectId },
      include: {
        lead: {
          include: {
            activities: { orderBy: { createdAt: "desc" }, take: 50 },
            tasks: { orderBy: { dueAt: "asc" }, take: 30 },
          },
        },
        demoRequests: { orderBy: { createdAt: "desc" }, take: 20 },
        onboarding: true,
      },
    });
    if (!prospect) throw new SalesCrmError("Prospect not found.", 404, "NOT_FOUND");
    if (!perms.canAssignAll && prospect.assignedToUserId !== actor.userId) {
      throw new SalesCrmError(
        "You can inspect only prospects assigned directly to you.",
        403,
        "FORBIDDEN",
      );
    }

    return {
      prospect,
      canManage: perms.canManageProspects,
      canBookDemo: perms.canBookDemos,
      canManageOnboarding: perms.canManageOnboarding,
    };
  });
}

export async function updateSalesProspect(
  actor: VerifiedPlatformActor,
  prospectIdInput: string,
  rawInput: unknown,
) {
  const prospectId = assertValidUuid(prospectIdInput, "prospect");
  const parsed = prospectUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new SalesCrmError(
      parsed.error.issues[0]?.message ?? "Invalid prospect payload.",
      400,
      "INVALID_INPUT",
    );
  }
  const input = parsed.data;

  return platformTx(actor, async (tx) => {
    const perms = await resolveSalesPermissions(tx, actor);
    if (!perms.canManageProspects) {
      throw new SalesCrmError("Updating prospects is forbidden.", 403, "FORBIDDEN");
    }

    const prospect = await tx.salesProspect.findUnique({
      where: { id: prospectId },
      include: { lead: { select: { id: true, status: true } } },
    });
    if (!prospect) throw new SalesCrmError("Prospect not found.", 404, "NOT_FOUND");
    if (!perms.canAssignAll && prospect.assignedToUserId !== actor.userId) {
      throw new SalesCrmError("You can modify only prospects assigned to you.", 403, "FORBIDDEN");
    }

    const nextStage = input.stage ?? prospect.stage;
    if (nextStage === "LOST" && prospect.stage !== "LOST" && !input.lostReason?.trim()) throw new SalesCrmError("Provide a reason for the lost deal.",400,"INVALID_INPUT");
    try {
      assertValidProspectTransition(prospect.stage, nextStage);
    } catch (err) {
      throw new SalesCrmError((err as Error).message, 409, "CONFLICT");
    }

    const now = new Date();
    const updated = await tx.salesProspect.update({
      where: { id: prospect.id },
      data: {
        stage: nextStage,
        lastInteractionAt: now,
        ...(input.requirementsSummary !== undefined
          ? {
              requirementsSummary: input.requirementsSummary
                ? sanitizeSalesText(input.requirementsSummary)
                : null,
            }
          : {}),
        ...(input.estimatedStudentCount !== undefined
          ? { estimatedStudentCount: input.estimatedStudentCount }
          : {}),
        ...(input.estimatedBranches !== undefined
          ? { estimatedBranches: input.estimatedBranches }
          : {}),
        ...(input.productInterests !== undefined ? { productInterests: input.productInterests } : {}),
        ...(input.selectedPlanCode !== undefined
          ? { selectedPlanCode: input.selectedPlanCode }
          : {}),
        ...(input.selectedTemplateSlug !== undefined
          ? { selectedTemplateSlug: input.selectedTemplateSlug }
          : {}),
        ...(input.targetTimeline !== undefined
          ? {
              targetTimeline: input.targetTimeline
                ? sanitizeSalesText(input.targetTimeline)
                : null,
            }
          : {}),
        ...(input.notes !== undefined
          ? { notes: input.notes ? sanitizeSalesText(input.notes) : null }
          : {}),
      },
    });

    await tx.salesLead.update({
      where: { id: prospect.leadId },
      data: {
        status: nextStage as SalesLeadStatusValue,
        ...(nextStage !== "LOST" ? { lostReason:null } : {}),
        ...(nextStage === "LOST" && input.lostReason
          ? { lostReason: sanitizeSalesText(input.lostReason) }
          : {}),
        ...(input.estimatedStudentCount !== undefined
          ? { estimatedStudentCount: input.estimatedStudentCount }
          : {}),
        ...(input.estimatedBranches !== undefined
          ? { estimatedBranches: input.estimatedBranches }
          : {}),
        ...(input.productInterests !== undefined ? { productInterests: input.productInterests } : {}),
        ...(input.selectedPlanCode !== undefined
          ? { selectedPlanCode: input.selectedPlanCode }
          : {}),
        ...(input.selectedTemplateSlug !== undefined
          ? { selectedTemplateSlug: input.selectedTemplateSlug }
          : {}),
      },
    });

    await tx.salesLeadActivity.create({
      data: {
        id: randomUUID(),
        leadId: prospect.leadId,
        prospectId: prospect.id,
        actorUserId: actor.userId,
        activityType: input.stage ? "PROSPECT_STAGE_CHANGE" : "PROSPECT_UPDATED",
        previousStatus: prospect.lead.status,
        newStatus: nextStage as SalesLeadStatusValue,
        summary: input.activityNote
          ? sanitizeSalesText(input.activityNote)
          : input.stage
            ? `Prospect stage moved from ${prospect.stage} to ${nextStage}.`
            : "Prospect requirements and notes updated.",
      },
    });

    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "sales.prospect.updated",
        entityType: "SalesProspect",
        entityId: prospect.id,
        metadata: { previousStage: prospect.stage, nextStage },
      },
    );

    return updated;
  });
}

/* -------------------------------------------------------------------------- */
/*                               DEMO REQUESTS                                */
/* -------------------------------------------------------------------------- */

export async function listSalesDemos(
  actor: VerifiedPlatformActor,
  filters: {
    q?: string;
    status?: string;
    demoType?: string;
    page?: number;
    pageSize?: number;
  } = {},
) {
  return platformTx(actor, async (tx) => {
    const perms = await resolveSalesPermissions(tx, actor);
    if (!perms.canBookDemos) {
      throw new SalesCrmError("Demo request access requires platform.sales.book_demos.", 403, "FORBIDDEN");
    }

    const page = Math.max(0, Math.floor(filters.page ?? 0));
    const pageSize = Math.min(50, Math.max(1, Math.floor(filters.pageSize ?? 25)));
    const scopeWhere: Prisma.SalesDemoRequestWhereInput = perms.canAssignAll
      ? {}
      : { assignedToUserId: actor.userId, lead: { assignedToUserId: actor.userId } };
    const where: Prisma.SalesDemoRequestWhereInput = { ...scopeWhere };

    if (filters.status) {
      if (!salesDemoStatuses.includes(filters.status as SalesDemoStatusValue)) {
        throw new SalesCrmError("Invalid demo status filter.", 400, "INVALID_INPUT");
      }
      where.status = filters.status as SalesDemoStatusValue;
    }

    if (filters.demoType) {
      if (!salesDemoTypes.includes(filters.demoType as (typeof salesDemoTypes)[number])) {
        throw new SalesCrmError("Invalid demo type filter.", 400, "INVALID_INPUT");
      }
      where.demoType = filters.demoType;
    }

    if (filters.q?.trim()) {
      const q = filters.q.trim();
      where.OR = [
        { referenceCode: { contains: q, mode: "insensitive" } },
        { lead: { schoolName: { contains: q, mode: "insensitive" } } },
        { lead: { contactName: { contains: q, mode: "insensitive" } } },
      ];
    }

    const [items, total] = await Promise.all([
      tx.salesDemoRequest.findMany({
        where,
        orderBy: [{ confirmedAt: "asc" }, { requestedDate: "asc" }, { createdAt: "desc" }],
        skip: page * pageSize,
        take: pageSize,
        include: {
          lead: {
            select: {
              id: true,
              referenceCode: true,
              schoolName: true,
              contactName: true,
              email: true,
              phone: true,
              city: true,
              stateProvince: true,
            },
          },
          prospect: { select: { id: true, referenceCode: true, stage: true } },
        },
      }),
      tx.salesDemoRequest.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
      canBookDemos: perms.canBookDemos,
    };
  });
}

export async function getSalesDemoDetail(actor: VerifiedPlatformActor, demoIdInput: string) {
  const demoId = assertValidUuid(demoIdInput, "demo request");
  return platformTx(actor, async (tx) => {
    const perms = await resolveSalesPermissions(tx, actor);
    if (!perms.canBookDemos) {
      throw new SalesCrmError("Demo request access requires platform.sales.book_demos.", 403, "FORBIDDEN");
    }

    const demo = await tx.salesDemoRequest.findUnique({
      where: { id: demoId },
      include: {
        lead: {
          include: {
            activities: { orderBy: { createdAt: "desc" }, take: 30 },
          },
        },
        prospect: true,
      },
    });
    if (!demo) throw new SalesCrmError("Demo request not found.", 404, "NOT_FOUND");
    if (!perms.canAssignAll && demo.assignedToUserId !== actor.userId) {
      throw new SalesCrmError(
        "You can inspect only demo requests assigned directly to you.",
        403,
        "FORBIDDEN",
      );
    }

    return {
      demo,
      canBookDemos: perms.canBookDemos,
    };
  });
}

export async function createSalesDemo(actor: VerifiedPlatformActor, rawInput: unknown) {
  const parsed = demoCreateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new SalesCrmError(
      parsed.error.issues[0]?.message ?? "Invalid demo booking request.",
      400,
      "INVALID_INPUT",
    );
  }
  const input = parsed.data;

  return platformTx(actor, async (tx) => {
    const perms = await resolveSalesPermissions(tx, actor);
    if (!perms.canBookDemos) {
      throw new SalesCrmError("Booking demos requires platform.sales.book_demos.", 403, "FORBIDDEN");
    }

    const lead = await tx.salesLead.findUnique({
      where: { id: input.leadId },
      include: { prospect: { select: { id: true, stage: true } } },
    });
    if (!lead) throw new SalesCrmError("Lead not found.", 404, "NOT_FOUND");
    if (!perms.canAssignAll && lead.assignedToUserId !== actor.userId) {
      throw new SalesCrmError(
        "You can schedule demos only for leads assigned to you.",
        403,
        "FORBIDDEN",
      );
    }

    const requestedDate = parseOptionalDate(input.requestedDate, "requested");
    const confirmedAt = parseOptionalDate(input.confirmedAt, "confirmed");
    const status: SalesDemoStatusValue = confirmedAt ? "CONFIRMED" : "PENDING_CONFIRMATION";

    const demoId = randomUUID();
    const demo = await tx.salesDemoRequest.create({
      data: {
        id: demoId,
        referenceCode: generateSalesReferenceCode("DEM"),
        leadId: lead.id,
        prospectId: lead.prospect?.id ?? null,
        assignedToUserId: lead.assignedToUserId ?? actor.userId,
        demoType: input.demoType,
        status,
        requestedDate,
        preferredTimeSlot: input.preferredTimeSlot
          ? sanitizeSalesText(input.preferredTimeSlot)
          : null,
        timezone: input.timezone,
        confirmedAt,
        requirementsSummary: input.requirementsSummary
          ? sanitizeSalesText(input.requirementsSummary)
          : lead.productInterests.join(", "),
        notes: input.notes ? sanitizeSalesText(input.notes) : null,
      },
    });

    const targetLeadStatus: SalesLeadStatusValue =
      status === "CONFIRMED" ? "DEMO_SCHEDULED" : "DEMO_REQUESTED";
    if (["NEW", "ASSIGNED", "CONTACTED", "QUALIFIED", "DEMO_REQUESTED"].includes(lead.status)) {
      await tx.salesLead.update({
        where: { id: lead.id },
        data: { status: targetLeadStatus },
      });
      if (lead.prospect && status === "CONFIRMED" && lead.prospect.stage === "QUALIFIED") {
        await tx.salesProspect.update({
          where: { id: lead.prospect.id },
          data: { stage: "DEMO_SCHEDULED", lastInteractionAt: new Date() },
        });
      }
    }

    await tx.salesLeadActivity.create({
      data: {
        id: randomUUID(),
        leadId: lead.id,
        prospectId: lead.prospect?.id ?? null,
        demoRequestId: demo.id,
        actorUserId: actor.userId,
        activityType: status === "CONFIRMED" ? "DEMO_CONFIRMED" : "DEMO_REQUESTED",
        previousStatus: lead.status,
        newStatus: targetLeadStatus,
        summary:
          status === "CONFIRMED"
            ? `Demo ${demo.referenceCode} confirmed for ${confirmedAt?.toISOString()} (${demo.timezone}).`
            : `Demo request ${demo.referenceCode} created (pending confirmation).`,
      },
    });

    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "sales.demo.created",
        entityType: "SalesDemoRequest",
        entityId: demo.id,
        metadata: { leadId: lead.id, status: demo.status, demoType: demo.demoType },
      },
    );

    return demo;
  });
}

export async function updateSalesDemo(
  actor: VerifiedPlatformActor,
  demoIdInput: string,
  rawInput: unknown,
) {
  const demoId = assertValidUuid(demoIdInput, "demo request");
  const parsed = demoUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new SalesCrmError(
      parsed.error.issues[0]?.message ?? "Invalid demo update payload.",
      400,
      "INVALID_INPUT",
    );
  }
  const input = parsed.data;

  return platformTx(actor, async (tx) => {
    const perms = await resolveSalesPermissions(tx, actor);
    if (!perms.canBookDemos) {
      throw new SalesCrmError("Updating demos requires platform.sales.book_demos.", 403, "FORBIDDEN");
    }

    const demo = await tx.salesDemoRequest.findUnique({
      where: { id: demoId },
      include: {
        lead: { select: { id: true, status: true } },
        prospect: { select: { id: true, stage: true } },
      },
    });
    if (!demo) throw new SalesCrmError("Demo request not found.", 404, "NOT_FOUND");
    if (!perms.canAssignAll && demo.assignedToUserId !== actor.userId) {
      throw new SalesCrmError("You can modify only demos assigned to you.", 403, "FORBIDDEN");
    }

    const nextStatus = input.status ?? demo.status;
    try {
      assertValidDemoTransition(demo.status, nextStatus);
    } catch (err) {
      throw new SalesCrmError((err as Error).message, 409, "CONFLICT");
    }

    const confirmedAt =
      input.confirmedAt !== undefined
        ? parseOptionalDate(input.confirmedAt, "confirmed")
        : demo.confirmedAt;
    const requestedDate =
      input.requestedDate !== undefined
        ? parseOptionalDate(input.requestedDate, "requested")
        : demo.requestedDate;

    if ((nextStatus === "CONFIRMED" || nextStatus === "RESCHEDULED") && !confirmedAt) {
      throw new SalesCrmError(
        "Confirming a demo requires an explicit confirmed date and time.",
        400,
        "INVALID_INPUT",
      );
    }

    const now = new Date();
    const updated = await tx.salesDemoRequest.update({
      where: { id: demo.id },
      data: {
        status: nextStatus,
        ...(input.demoType !== undefined ? { demoType: input.demoType } : {}),
        ...(input.requestedDate !== undefined ? { requestedDate } : {}),
        ...(input.preferredTimeSlot !== undefined
          ? {
              preferredTimeSlot: input.preferredTimeSlot
                ? sanitizeSalesText(input.preferredTimeSlot)
                : null,
            }
          : {}),
        ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
        ...(input.confirmedAt !== undefined ? { confirmedAt } : {}),
        ...(nextStatus === "RESCHEDULED" && input.confirmedAt && confirmedAt?.getTime() !== demo.confirmedAt?.getTime() ? { rescheduledFrom: demo.confirmedAt ?? demo.requestedDate } : {}),
        ...(nextStatus === "COMPLETED" ? { completedAt: demo.completedAt ?? now } : {}),
        ...(nextStatus === "CANCELLED" ? { cancelledAt: demo.cancelledAt ?? now } : { cancelledAt:null, cancellationReason:null }),
        ...(input.cancellationReason !== undefined
          ? {
              cancellationReason: input.cancellationReason
                ? sanitizeSalesText(input.cancellationReason)
                : null,
            }
          : {}),
        ...(input.requirementsSummary !== undefined
          ? {
              requirementsSummary: input.requirementsSummary
                ? sanitizeSalesText(input.requirementsSummary)
                : null,
            }
          : {}),
        ...(input.notes !== undefined
          ? { notes: input.notes ? sanitizeSalesText(input.notes) : null }
          : {}),
        ...(input.outcomeSummary !== undefined
          ? {
              outcomeSummary: input.outcomeSummary ? sanitizeSalesText(input.outcomeSummary) : null,
            }
          : {}),
      },
    });

    if ((nextStatus === "CONFIRMED" || nextStatus === "RESCHEDULED") && ["NEW", "ASSIGNED", "CONTACTED", "QUALIFIED", "DEMO_REQUESTED"].includes(demo.lead.status)) {
      await tx.salesLead.update({ where: { id: demo.leadId }, data: { status: "DEMO_SCHEDULED" } });
      if (demo.prospect && demo.prospect.stage === "QUALIFIED") {
        await tx.salesProspect.update({
          where: { id: demo.prospect.id },
          data: { stage: "DEMO_SCHEDULED", lastInteractionAt: now },
        });
      }
    } else if (nextStatus === "COMPLETED" && ["DEMO_REQUESTED", "DEMO_SCHEDULED", "QUALIFIED"].includes(demo.lead.status)) {
      await tx.salesLead.update({ where: { id: demo.leadId }, data: { status: "DEMO_COMPLETED" } });
      if (demo.prospect && ["QUALIFIED", "DEMO_SCHEDULED"].includes(demo.prospect.stage)) {
        await tx.salesProspect.update({
          where: { id: demo.prospect.id },
          data: { stage: "DEMO_COMPLETED", lastInteractionAt: now },
        });
      }
    }

    await tx.salesLeadActivity.create({
      data: {
        id: randomUUID(),
        leadId: demo.leadId,
        prospectId: demo.prospectId,
        demoRequestId: demo.id,
        actorUserId: actor.userId,
        activityType: `DEMO_${nextStatus}`,
        summary: input.outcomeSummary
          ? sanitizeSalesText(input.outcomeSummary)
          : `Demo ${demo.referenceCode} updated to ${nextStatus}${confirmedAt ? ` (${confirmedAt.toISOString()})` : ""}.`,
      },
    });

    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "sales.demo.updated",
        entityType: "SalesDemoRequest",
        entityId: demo.id,
        metadata: { previousStatus: demo.status, nextStatus },
      },
    );

    return updated;
  });
}

/* -------------------------------------------------------------------------- */
/*                                 FOLLOW-UPS                                 */
/* -------------------------------------------------------------------------- */

export async function listSalesFollowUps(
  actor: VerifiedPlatformActor,
  filters: {
    bucket?: string;
    page?: number;
    priority?: string;
    q?: string;
    dateFrom?: string;
    dateTo?: string;
  } = {},
) {
  return platformTx(actor, async (tx) => {
    const perms = await resolveSalesPermissions(tx, actor);
    if (!perms.canViewLeads) {
      throw new SalesCrmError("Follow-up workspace access is forbidden.", 403, "FORBIDDEN");
    }

    const scopeWhere: Prisma.SalesFollowUpTaskWhereInput = perms.canAssignAll
      ? {}
      : { assignedToUserId: actor.userId, lead: { assignedToUserId: actor.userId } };
    const where: Prisma.SalesFollowUpTaskWhereInput = { ...scopeWhere };

    if (filters.priority) {
      where.priority = filters.priority;
    }

    if (filters.dateFrom || filters.dateTo) {
      const dueFilter: Prisma.DateTimeFilter = {};
      const boundary = (date: string, end: boolean) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return parseOptionalDate(date, "calendar")!;
        const result = parseOptionalDate(date + (end ? "T23:59:59.999" : "T00:00:00") + "+05:30", "calendar")!;
        if (salesDay(result) !== date) throw new SalesCrmError("Invalid calendar day.", 400, "INVALID_INPUT");
        return result;
      };
      if (filters.dateFrom) dueFilter.gte = boundary(filters.dateFrom, false);
      if (filters.dateTo) dueFilter.lte = boundary(filters.dateTo, true);
      where.dueAt = dueFilter;
    }

    if (filters.q?.trim()) {
      const q = filters.q.trim();
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { lead: { schoolName: { contains: q, mode: "insensitive" } } },
        { lead: { contactName: { contains: q, mode: "insensitive" } } },
      ];
    }

    const { startOfToday, endOfToday } = salesDayBounds();
    const conditions = {
      overdue: { status: "PENDING", dueAt: { lt: startOfToday } },
      today: { status: "PENDING", dueAt: { gte: startOfToday, lte: endOfToday } },
      upcoming: { status: "PENDING", dueAt: { gt: endOfToday } },
      completed: { status: "COMPLETED" },
      cancelled: { status: "CANCELLED" },
    } satisfies Record<string, Prisma.SalesFollowUpTaskWhereInput>;
    type Bucket = keyof typeof conditions;
    const keys = Object.keys(conditions) as Bucket[];
    const bucket = keys.find(key => key === filters.bucket);
    if (filters.bucket && !bucket && filters.bucket !== "all") throw new SalesCrmError("Invalid follow-up group.", 400, "INVALID_INPUT");
    const counts = Object.fromEntries(await Promise.all(keys.map(async key =>
      [key, await tx.salesFollowUpTask.count({ where: { ...where, AND: conditions[key] } })]
    ))) as Record<Bucket, number>;
    const total = bucket ? counts[bucket] : Object.values(counts).reduce((a, b) => a + b, 0);
    const pageSize = 30;
    const page = Math.min(Math.max(0, Math.ceil(total / pageSize) - 1),
      Number.isSafeInteger(filters.page) ? Math.max(0, filters.page ?? 0) : 0);
    const tasks = await tx.salesFollowUpTask.findMany({
      where: bucket ? { ...where, AND: conditions[bucket] } : where,
      orderBy: [{ dueAt: bucket === "completed" || bucket === "cancelled" ? "desc" : "asc" }, { id: "asc" }],
      skip: page * pageSize,
      take: pageSize,
      include: {
        lead: {
          select: {
            id: true,
            referenceCode: true,
            schoolName: true,
            contactName: true,
            status: true,
            phone: true,
            email: true,
          },
        },
        prospect: {
          select: { id: true, referenceCode: true, stage: true },
        },
      },
    });

    const groups: Record<Bucket, typeof tasks> = { overdue: [], today: [], upcoming: [], completed: [], cancelled: [] };
    for (const task of tasks) {
      const key = task.status === "COMPLETED" ? "completed" : task.status === "CANCELLED" ? "cancelled"
        : task.dueAt < startOfToday ? "overdue" : task.dueAt <= endOfToday ? "today" : "upcoming";
      groups[key].push(task);
    }
    return {
      canManage: perms.canManageLeads, counts, groups, items: tasks, total, pageSize, page,
    };
  });
}

export async function createSalesFollowUp(actor: VerifiedPlatformActor, rawInput: unknown) {
  const parsed = followUpCreateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new SalesCrmError(
      parsed.error.issues[0]?.message ?? "Invalid follow-up payload.",
      400,
      "INVALID_INPUT",
    );
  }
  const input = parsed.data;
  const dueAt = parseOptionalDate(input.dueAt, "dueAt");
  if (!dueAt) throw new SalesCrmError("Valid due date is required.", 400, "INVALID_INPUT");

  return platformTx(actor, async (tx) => {
    const perms = await resolveSalesPermissions(tx, actor);
    if (!perms.canManageLeads) {
      throw new SalesCrmError("Creating follow-ups is forbidden.", 403, "FORBIDDEN");
    }

    const lead = await tx.salesLead.findUnique({
      where: { id: input.leadId },
      include: { prospect: { select: { id: true } } },
    });
    if (!lead) throw new SalesCrmError("Lead not found.", 404, "NOT_FOUND");
    if (!perms.canAssignAll && lead.assignedToUserId !== actor.userId) {
      throw new SalesCrmError(
        "You can schedule follow-ups only for leads assigned to you.",
        403,
        "FORBIDDEN",
      );
    }

    const task = await tx.salesFollowUpTask.create({
      data: {
        id: randomUUID(),
        leadId: lead.id,
        prospectId: lead.prospect?.id ?? null,
        assignedToUserId: lead.assignedToUserId ?? actor.userId,
        title: sanitizeSalesText(input.title),
        followUpType: input.followUpType,
        priority: input.priority,
        status: "PENDING",
        dueAt,
        notes: input.notes ? sanitizeSalesText(input.notes) : null,
      },
    });

    await syncLeadNextFollowUpInTx(tx, lead.id);

    await tx.salesLeadActivity.create({
      data: {
        id: randomUUID(),
        leadId: lead.id,
        prospectId: lead.prospect?.id ?? null,
        actorUserId: actor.userId,
        activityType: "FOLLOW_UP_SCHEDULED",
        summary: `Follow-up scheduled (${task.followUpType}, ${task.priority}): ${task.title}`,
        nextFollowUpAt: dueAt,
      },
    });

    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "sales.followup.created",
        entityType: "SalesFollowUpTask",
        entityId: task.id,
        metadata: { leadId: lead.id, dueAt: dueAt.toISOString() },
      },
    );

    return task;
  });
}

export async function updateSalesFollowUp(
  actor: VerifiedPlatformActor,
  taskIdInput: string,
  rawInput: unknown,
) {
  const taskId = assertValidUuid(taskIdInput, "follow-up task");
  const parsed = followUpUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new SalesCrmError(
      parsed.error.issues[0]?.message ?? "Invalid follow-up update payload.",
      400,
      "INVALID_INPUT",
    );
  }
  const input = parsed.data;

  return platformTx(actor, async (tx) => {
    const perms = await resolveSalesPermissions(tx, actor);
    if (!perms.canManageLeads) {
      throw new SalesCrmError("Updating follow-ups is forbidden.", 403, "FORBIDDEN");
    }

    const task = await tx.salesFollowUpTask.findUnique({
      where: { id: taskId },
      include: { lead: { select: { id: true, assignedToUserId: true } } },
    });
    if (!task) throw new SalesCrmError("Follow-up task not found.", 404, "NOT_FOUND");
    if (
      !perms.canAssignAll &&
      (task.assignedToUserId !== actor.userId || task.lead.assignedToUserId !== actor.userId)
    ) {
      throw new SalesCrmError(
        "You can modify only follow-ups assigned to you.",
        403,
        "FORBIDDEN",
      );
    }

    if (task.status !== "PENDING") {
      throw new SalesCrmError("This follow-up has already been closed. Refresh the queue.", 409, "CONFLICT");
    }
    const dueAt = input.dueAt !== undefined ? parseOptionalDate(input.dueAt, "dueAt") : task.dueAt;
    if (!dueAt) throw new SalesCrmError("Valid due date is required.", 400, "INVALID_INPUT");

    const nextStatus = input.status ?? task.status;
    const completedAt =
      nextStatus === "COMPLETED" ? task.completedAt ?? new Date() : nextStatus === "PENDING" ? null : task.completedAt;

    const updated = await tx.salesFollowUpTask.update({
      where: { id: task.id, status: "PENDING", assignedToUserId: task.assignedToUserId },
      data: {
        status: nextStatus,
        dueAt,
        completedAt,
        ...(input.title !== undefined ? { title: sanitizeSalesText(input.title) } : {}),
        ...(input.followUpType !== undefined ? { followUpType: input.followUpType } : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(input.notes !== undefined
          ? { notes: input.notes ? sanitizeSalesText(input.notes) : null }
          : {}),
        ...(input.outcomeNotes !== undefined
          ? { outcomeNotes: input.outcomeNotes ? sanitizeSalesText(input.outcomeNotes) : null }
          : {}),
      },
    });

    await syncLeadNextFollowUpInTx(tx, task.leadId);

    const actionSummary =
      nextStatus === "COMPLETED"
        ? `Follow-up completed: ${updated.title}${updated.outcomeNotes ? ` — ${updated.outcomeNotes}` : ""}`
        : nextStatus === "CANCELLED"
          ? `Follow-up cancelled: ${updated.title}`
          : input.dueAt
            ? `Follow-up rescheduled to ${dueAt.toISOString()}: ${updated.title}`
            : `Follow-up updated: ${updated.title}`;

    await tx.salesLeadActivity.create({
      data: {
        id: randomUUID(),
        leadId: task.leadId,
        prospectId: task.prospectId,
        actorUserId: actor.userId,
        activityType: `FOLLOW_UP_${nextStatus}`,
        summary: actionSummary,
        nextFollowUpAt: nextStatus === "PENDING" ? dueAt : null,
      },
    });

    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "sales.followup.updated",
        entityType: "SalesFollowUpTask",
        entityId: task.id,
        metadata: { status: nextStatus, leadId: task.leadId },
      },
    );

    return updated;
  });
}

/* -------------------------------------------------------------------------- */
/*                             SCHOOL ONBOARDING                              */
/* -------------------------------------------------------------------------- */

export async function listSalesOnboardings(
  actor: VerifiedPlatformActor,
  filters: { q?: string; stage?: string } = {},
) {
  return platformTx(actor, async (tx) => {
    const perms = await resolveSalesPermissions(tx, actor);
    if (!perms.canManageOnboarding) {
      throw new SalesCrmError(
        "Onboarding workspace requires platform.sales.manage_onboarding.",
        403,
        "FORBIDDEN",
      );
    }

    const where: Prisma.SalesSchoolOnboardingWhereInput = perms.canAssignAll
      ? {}
      : { assignedToUserId: actor.userId, lead: { assignedToUserId: actor.userId } };

    if (filters.stage) {
      if (!salesOnboardingStages.includes(filters.stage as SalesOnboardingStageValue)) {
        throw new SalesCrmError("Invalid onboarding stage filter.", 400, "INVALID_INPUT");
      }
      where.stage = filters.stage as SalesOnboardingStageValue;
    }

    if (filters.q?.trim()) {
      const q = filters.q.trim();
      where.OR = [
        { schoolName: { contains: q, mode: "insensitive" } },
        { referenceCode: { contains: q, mode: "insensitive" } },
        { lead: { contactName: { contains: q, mode: "insensitive" } } },
      ];
    }

    const items = await tx.salesSchoolOnboarding.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      include: {
        lead: {
          select: {
            id: true,
            referenceCode: true,
            contactName: true,
            email: true,
            city: true,
            stateProvince: true,
          },
        },
        prospect: {
          select: { id: true, referenceCode: true, stage: true },
        },
        school: {
          select: { id: true, schoolCode: true, status: true },
        },
      },
    });

    return {
      items,
      canProvisionSchools: perms.canCreateSchools,
    };
  });
}

export async function getSalesOnboardingDetail(
  actor: VerifiedPlatformActor,
  onboardingIdInput: string,
) {
  const onboardingId = assertValidUuid(onboardingIdInput, "onboarding record");
  return platformTx(actor, async (tx) => {
    const perms = await resolveSalesPermissions(tx, actor);
    if (!perms.canManageOnboarding) {
      throw new SalesCrmError(
        "Onboarding workspace requires platform.sales.manage_onboarding.",
        403,
        "FORBIDDEN",
      );
    }

    const onboarding = await tx.salesSchoolOnboarding.findUnique({
      where: { id: onboardingId },
      include: {
        lead: {
          include: {
            activities: { orderBy: { createdAt: "desc" }, take: 30 },
          },
        },
        prospect: true,
        school: {
          select: {
            id: true,
            schoolCode: true,
            slug: true,
            name: true,
            status: true,
            provisioningRecord: { select: { status: true, completedAt: true } },
            website: { select: { publicationStatus: true } },
          },
        },
      },
    });
    if (!onboarding) throw new SalesCrmError("Onboarding record not found.", 404, "NOT_FOUND");
    if (!perms.canAssignAll && onboarding.assignedToUserId !== actor.userId) {
      throw new SalesCrmError(
        "You can inspect only school onboarding records assigned to you.",
        403,
        "FORBIDDEN",
      );
    }

    return {
      onboarding,
      canProvisionSchools: perms.canCreateSchools,
    };
  });
}

export async function createSalesOnboarding(actor: VerifiedPlatformActor, rawInput: unknown) {
  const parsed = onboardingCreateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new SalesCrmError(
      parsed.error.issues[0]?.message ?? "Invalid onboarding creation payload.",
      400,
      "INVALID_INPUT",
    );
  }
  const input = parsed.data;

  return platformTx(actor, async (tx) => {
    const perms = await resolveSalesPermissions(tx, actor);
    if (!perms.canManageOnboarding) {
      throw new SalesCrmError(
        "Onboarding handoff creation requires platform.sales.manage_onboarding.",
        403,
        "FORBIDDEN",
      );
    }

    await tx.$queryRaw`SELECT id FROM sales_leads WHERE id = ${input.leadId}::uuid FOR UPDATE`;
    const lead = await tx.salesLead.findUnique({
      where: { id: input.leadId },
      include: {
        prospect: { select: { id: true, stage: true } },
        onboarding: { select: { id: true } },
      },
    });
    if (!lead) throw new SalesCrmError("Lead not found.", 404, "NOT_FOUND");
    if (!perms.canAssignAll && lead.assignedToUserId !== actor.userId) {
      throw new SalesCrmError(
        "You can initiate onboarding handoff only for leads assigned to you.",
        403,
        "FORBIDDEN",
      );
    }
    if (lead.onboarding) {
      throw new SalesCrmError(
        "An onboarding handoff record already exists for this school.",
        409,
        "CONFLICT",
      );
    }
    if (!["PROPOSAL_SENT", "NEGOTIATION", "WON"].includes(lead.status)) {
      throw new SalesCrmError(
        "Onboarding handoff requires a proposal, negotiation, or won opportunity.",
        409,
        "CONFLICT",
      );
    }

    const requirements = onboardingRequirementsSchema.parse({
      schoolType: lead.schoolType ?? undefined,
      estimatedStudentCount: lead.estimatedStudentCount ?? undefined,
      estimatedBranches: lead.estimatedBranches,
      selectedPlanCode: lead.selectedPlanCode ?? undefined,
      selectedTemplateSlug: lead.selectedTemplateSlug ?? undefined,
      modulesRequested: lead.productInterests.length ? lead.productInterests : ["school-erp"],
      ...input.requirements,
    });
    const checklist = onboardingChecklistSchema.parse({
      discoveryNotesVerified: Boolean(lead.notes),
      primaryContactVerified: Boolean(lead.email && lead.phone),
    });

    const onboardingId = randomUUID();
    const created = await tx.salesSchoolOnboarding.create({
      data: {
        id: onboardingId,
        referenceCode: generateSalesReferenceCode("ONB"),
        leadId: lead.id,
        prospectId: lead.prospect?.id ?? null,
        assignedToUserId: lead.assignedToUserId ?? actor.userId,
        stage: "REQUIREMENTS_RECORDED",
        responsibleDepartment: "SALES",
        schoolName: lead.schoolName,
        requirementsJson: requirements,
        checklistJson: checklist,
        pendingRequirements: input.pendingRequirements
          ? sanitizeSalesText(input.pendingRequirements)
          : null,
        notes: input.notes ? sanitizeSalesText(input.notes) : null,
      },
    });

    await tx.salesLeadActivity.create({
      data: {
        id: randomUUID(),
        leadId: lead.id,
        prospectId: lead.prospect?.id ?? null,
        onboardingId: created.id,
        actorUserId: actor.userId,
        activityType: "ONBOARDING_STARTED",
        summary: `School onboarding handoff ${created.referenceCode} initiated (stage: REQUIREMENTS_RECORDED).`,
      },
    });

    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "sales.onboarding.created",
        entityType: "SalesSchoolOnboarding",
        entityId: created.id,
        metadata: { leadId: lead.id, stage: created.stage },
      },
    );

    return created;
  });
}

export async function updateSalesOnboarding(
  actor: VerifiedPlatformActor,
  onboardingIdInput: string,
  rawInput: unknown,
) {
  const onboardingId = assertValidUuid(onboardingIdInput, "onboarding record");
  const parsed = onboardingUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new SalesCrmError(
      parsed.error.issues[0]?.message ?? "Invalid onboarding update payload.",
      400,
      "INVALID_INPUT",
    );
  }
  const input = parsed.data;

  return platformTx(actor, async (tx) => {
    const perms = await resolveSalesPermissions(tx, actor);
    if (!perms.canManageOnboarding) {
      throw new SalesCrmError(
        "Onboarding updates require platform.sales.manage_onboarding.",
        403,
        "FORBIDDEN",
      );
    }

    const onboarding = await tx.salesSchoolOnboarding.findUnique({
      where: { id: onboardingId },
    });
    if (!onboarding) throw new SalesCrmError("Onboarding record not found.", 404, "NOT_FOUND");
    if (!perms.canAssignAll && onboarding.assignedToUserId !== actor.userId) {
      throw new SalesCrmError(
        "You can modify only onboarding records assigned to you.",
        403,
        "FORBIDDEN",
      );
    }

    const nextStage = input.stage ?? onboarding.stage;
    if (!perms.canCreateSchools && (!["REQUIREMENTS_RECORDED", "SCHOOL_INFO_COLLECTED", "ADMINISTRATIVE_REVIEW"].includes(onboarding.stage) || nextStage === "PROVISIONING_PENDING")) {
      throw new SalesCrmError("Admin approval is required to manage provisioning.", 403, "FORBIDDEN");
    }
    try {
      assertValidSalesOnboardingTransition(onboarding.stage, nextStage, perms.canCreateSchools);
    } catch (err) {
      const message = (err as Error).message;
      const isForbidden = message.includes("Platform Operations / Super Admin");
      throw new SalesCrmError(message, isForbidden ? 403 : 409, isForbidden ? "FORBIDDEN" : "CONFLICT");
    }

    const mergedRequirements = input.requirements
      ? onboardingRequirementsSchema.parse({
          ...(onboarding.requirementsJson as Record<string, unknown>),
          ...input.requirements,
        })
      : (onboarding.requirementsJson as Prisma.InputJsonValue);
    const mergedChecklist = input.checklist
      ? onboardingChecklistSchema.parse({
          ...(onboarding.checklistJson as Record<string, unknown>),
          ...input.checklist,
        })
      : (onboarding.checklistJson as Prisma.InputJsonValue);

    if (nextStage === "ADMINISTRATIVE_REVIEW") {
      const checks = onboardingChecklistSchema.parse(mergedChecklist);
      if (!checks.primaryContactVerified || !checks.schoolProfileCollected || !checks.handoffPacketReviewed) {
        throw new SalesCrmError("Check the school profile, primary contact and handoff packet before submission.", 400, "INVALID_INPUT");
      }
    }
    const updated = await tx.salesSchoolOnboarding.update({
      where: { id: onboarding.id, stage: onboarding.stage, assignedToUserId: onboarding.assignedToUserId },
      data: {
        stage: nextStage,
        responsibleDepartment: departmentForOnboardingStage(nextStage),
        requirementsJson: mergedRequirements,
        checklistJson: mergedChecklist,
        ...(input.pendingRequirements !== undefined
          ? {
              pendingRequirements: input.pendingRequirements
                ? sanitizeSalesText(input.pendingRequirements)
                : null,
            }
          : {}),
        ...(input.notes !== undefined
          ? { notes: input.notes ? sanitizeSalesText(input.notes) : null }
          : {}),
        ...(nextStage === "ADMINISTRATIVE_REVIEW" && !onboarding.submittedForReviewAt
          ? { submittedForReviewAt: new Date() }
          : {}),
      },
    });

    await tx.salesLeadActivity.create({
      data: {
        id: randomUUID(),
        leadId: onboarding.leadId,
        prospectId: onboarding.prospectId,
        onboardingId: onboarding.id,
        actorUserId: actor.userId,
        activityType: input.stage ? "ONBOARDING_STAGE_CHANGE" : "ONBOARDING_UPDATED",
        summary: input.activityNote
          ? sanitizeSalesText(input.activityNote)
          : input.stage
            ? `Onboarding handoff ${onboarding.referenceCode} moved to ${nextStage} (Dept: ${updated.responsibleDepartment}).`
            : `Onboarding intake checklist and requirements updated for ${onboarding.referenceCode}.`,
      },
    });

    await writePlatformAuditEvent(
      tx,
      { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      {
        action: "sales.onboarding.updated",
        entityType: "SalesSchoolOnboarding",
        entityId: onboarding.id,
        metadata: { previousStage: onboarding.stage, nextStage },
      },
    );

    return updated;
  });
}

/* -------------------------------------------------------------------------- */
/*                                 ANALYTICS                                  */
/* -------------------------------------------------------------------------- */

function resolveAnalyticsRange(input: {
  preset: "7d" | "30d" | "current_month" | "previous_month" | "custom";
  dateFrom?: string;
  dateTo?: string;
}): { start: Date; end: Date } {
  const { startOfToday, endOfToday: end } = salesDayBounds();
  if (input.preset === "7d" || input.preset === "30d") {
    return { start: new Date(startOfToday.getTime() - (input.preset === "7d" ? 6 : 29) * 86400000), end };
  }
  const thisMonth = new Date(salesDay(startOfToday).slice(0,7) + "-01T00:00:00+05:30");
  if (input.preset === "current_month") return { start:thisMonth, end };
  if (input.preset === "previous_month") {
    const last = new Date(thisMonth.getTime() - 1);
    return { start:new Date(salesDay(last).slice(0,7) + "-01T00:00:00+05:30"), end:last };
  }
  const start = parseOptionalDate(input.dateFrom, "dateFrom");
  const customEnd = parseOptionalDate(input.dateTo, "dateTo");
  if (!start || !customEnd) {
    throw new SalesCrmError(
      "Custom date range requires both start and end dates.",
      400,
      "INVALID_INPUT",
    );
  }
  start.setTime(salesDayBounds(start).startOfToday.getTime());
  customEnd.setTime(salesDayBounds(customEnd).endOfToday.getTime());
  if (start > customEnd) {
    throw new SalesCrmError("Start date cannot be after end date.", 400, "INVALID_INPUT");
  }
  const diffDays = (customEnd.getTime() - start.getTime()) / (24 * 60 * 60 * 1000);
  if (diffDays > 366) {
    throw new SalesCrmError("Custom date range cannot exceed 366 days.", 400, "INVALID_INPUT");
  }
  return { start, end: customEnd };
}

export async function getSalesAnalyticsReport(
  actor: VerifiedPlatformActor,
  rawQuery: unknown = {},
) {
  const parsed = salesAnalyticsQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    throw new SalesCrmError(
      parsed.error.issues[0]?.message ?? "Invalid analytics filter parameters.",
      400,
      "INVALID_INPUT",
    );
  }
  const query = parsed.data;
  const { start, end } = resolveAnalyticsRange(query);

  return platformTx(actor, async (tx) => {
    const perms = await resolveSalesPermissions(tx, actor);
    if (!perms.canViewAnalytics) {
      throw new SalesCrmError(
        "Sales analytics requires platform.sales.analytics.view permission.",
        403,
        "FORBIDDEN",
      );
    }

    const canAssignAll = perms.canAssignAll;
    const assignedScope = canAssignAll ? {} : { assignedToUserId: actor.userId };

    const leadWhere: Prisma.SalesLeadWhereInput = {
      ...assignedScope,
      createdAt: { gte: start, lte: end },
      ...(query.leadSource ? { leadSource: query.leadSource } : {}),
      ...(query.status ? { status: query.status } : {}),
    };

    const taskScope: Prisma.SalesFollowUpTaskWhereInput = {
      ...assignedScope,
      createdAt: { gte: start, lte: end },
      ...(!canAssignAll || query.leadSource || query.status
        ? {
            lead: {
              ...assignedScope,
              ...(query.leadSource ? { leadSource: query.leadSource } : {}),
              ...(query.status ? { status: query.status } : {}),
            },
          }
        : {}),
    };

    const demoScope: Prisma.SalesDemoRequestWhereInput = {
      ...assignedScope,
      createdAt: { gte: start, lte: end },
      ...(!canAssignAll || query.leadSource || query.status
        ? {
            lead: {
              ...assignedScope,
              ...(query.leadSource ? { leadSource: query.leadSource } : {}),
              ...(query.status ? { status: query.status } : {}),
            },
          }
        : {}),
    };

    const [
      leads,
      byStatus,
      bySource,
      prospectCount,
      demoByStatus,
      taskCounts,
      overdueFollowUps,
      contactActivities,
      qualifiedActivities,
      scopedSources,
    ] = await Promise.all([
      tx.salesLead.findMany({
        where: leadWhere,
        select: { id: true, status: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      }),
      tx.salesLead.groupBy({ by: ["status"], where: leadWhere, _count: { _all: true } }),
      tx.salesLead.groupBy({ by: ["leadSource"], where: leadWhere, _count: { _all: true } }),
      tx.salesProspect.count({
        where: {
          ...assignedScope,
          convertedAt: { gte: start, lte: end },
          ...(!canAssignAll || query.leadSource || query.status
            ? {
                lead: {
                  ...assignedScope,
                  ...(query.leadSource ? { leadSource: query.leadSource } : {}),
                  ...(query.status ? { status: query.status } : {}),
                },
              }
            : {}),
        },
      }),
      tx.salesDemoRequest.groupBy({ by: ["status"], where: demoScope, _count: { _all: true } }),
      tx.salesFollowUpTask.groupBy({ by: ["status"], where: taskScope, _count: { _all: true } }),
      tx.salesFollowUpTask.count({
        where: {
          ...taskScope,
          status: "PENDING",
          dueAt: { lt: salesDayBounds().startOfToday },
        },
      }),
      tx.salesLeadActivity.findMany({
        where: {
          newStatus: "CONTACTED",
          actorUserId: { not: null },
          lead: leadWhere,
        },
        select: {
          leadId: true,
          createdAt: true,
          lead: { select: { createdAt: true } },
        },
      }),
      tx.salesLeadActivity.findMany({
        where: {
          newStatus: "QUALIFIED",
          actorUserId: { not: null },
          lead: leadWhere,
        },
        select: {
          leadId: true,
          createdAt: true,
          lead: { select: { createdAt: true } },
        },
      }),
      tx.salesLead.groupBy({ by: ["leadSource"], where: assignedScope, _count: { _all: true } }),
    ]);

    const assignedLeads = leads.length;
    const statusMap = new Map(byStatus.map((r) => [r.status, r._count._all]));
    const wonSchools = statusMap.get("WON") ?? 0;

    const demoMap = new Map(demoByStatus.map((r) => [r.status, r._count._all]));
    const totalDemos = demoByStatus.reduce((s, r) => s + r._count._all, 0);
    const completedDemos = demoMap.get("COMPLETED") ?? 0;

    const taskMap = new Map(taskCounts.map((r) => [r.status, r._count._all]));
    const pendingTasks = taskMap.get("PENDING") ?? 0;
    const completedTasks = taskMap.get("COMPLETED") ?? 0;
    const cancelledTasks = taskMap.get("CANCELLED") ?? 0;
    const totalActionableTasks = pendingTasks + completedTasks;

    const conversionRatePct =
      assignedLeads > 0 ? Number(((wonSchools / assignedLeads) * 100).toFixed(1)) : 0;
    const followUpCompletionRatePct =
      totalActionableTasks > 0
        ? Number(((completedTasks / totalActionableTasks) * 100).toFixed(1))
        : 0;
    const demoCompletionRatePct =
      totalDemos > 0 ? Number(((completedDemos / totalDemos) * 100).toFixed(1)) : 0;

    const firstContactHours = new Map<string, number>();
    for (const act of contactActivities) {
      const diffHours = (act.createdAt.getTime() - act.lead.createdAt.getTime()) / 3_600_000;
      if (diffHours >= 0) {
        const existing = firstContactHours.get(act.leadId);
        if (existing === undefined || diffHours < existing) {
          firstContactHours.set(act.leadId, diffHours);
        }
      }
    }
    const avgHoursToContact =
      firstContactHours.size > 0
        ? Number(
            (
              Array.from(firstContactHours.values()).reduce((a, b) => a + b, 0) /
              firstContactHours.size
            ).toFixed(1),
          )
        : null;

    const qualifyDays = new Map<string, number>();
    for (const act of qualifiedActivities) {
      const diffDays = (act.createdAt.getTime() - act.lead.createdAt.getTime()) / 86_400_000;
      if (diffDays >= 0) {
        const existing = qualifyDays.get(act.leadId);
        if (existing === undefined || diffDays < existing) {
          qualifyDays.set(act.leadId, diffDays);
        }
      }
    }
    const avgDaysToQualify =
      qualifyDays.size > 0
        ? Number(
            (Array.from(qualifyDays.values()).reduce((a, b) => a + b, 0) / qualifyDays.size).toFixed(
              1,
            ),
          )
        : null;

    const trendMap = new Map<string, { date: string; leads: number; won: number }>();
    const totalDays = Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1;
    if (totalDays <= 45) {
      for (let i = 0; i < totalDays; i += 1) {
        const d = new Date(start.getTime() + i * 86_400_000);
        const key = salesDay(d);
        trendMap.set(key, { date: key.slice(5), leads: 0, won: 0 });
      }
      for (const lead of leads) {
        const key = salesDay(lead.createdAt);
        const entry = trendMap.get(key);
        if (entry) {
          entry.leads += 1;
          if (lead.status === "WON") entry.won += 1;
        }
      }
    } else {
      for (const lead of leads) {
        const key = salesDay(lead.createdAt).slice(0, 7);
        const entry = trendMap.get(key) ?? { date: key, leads: 0, won: 0 };
        entry.leads += 1;
        if (lead.status === "WON") entry.won += 1;
        trendMap.set(key, entry);
      }
    }

    return {
      filters: {
        preset: query.preset,
        dateFrom: salesDay(start),
        dateTo: salesDay(end),
        leadSource: query.leadSource ?? null,
        status: query.status ?? null,
      },
      scope: canAssignAll ? "PLATFORM" : "ASSIGNED_EXECUTIVE",
      availableSources: scopedSources.map((s) => s.leadSource).sort(),
      // Backward-compatible summary fields
      byStatus: byStatus.map((row) => ({ status: row.status, count: row._count._all })),
      bySource: bySource.map((row) => ({ source: row.leadSource, count: row._count._all })),
      overdueFollowUps,
      summary: {
        assignedLeads,
        qualifiedProspects: prospectCount,
        demoRequests: totalDemos,
        completedDemos,
        convertedSchools: wonSchools,
        conversionRatePct,
        followUpCompletionRatePct,
        demoCompletionRatePct,
        pendingFollowUps: pendingTasks,
        completedFollowUps: completedTasks,
        cancelledFollowUps: cancelledTasks,
        overdueFollowUps,
        avgHoursToContact,
        contactSampleSize: firstContactHours.size,
        avgDaysToQualify,
        qualifySampleSize: qualifyDays.size,
      },
      charts: {
        leadAcquisitionTrend: Array.from(trendMap.values()),
        pipelineDistribution: byStatus
          .map((row) => ({ name: row.status.replaceAll("_", " "), value: row._count._all }))
          .filter((row) => row.value > 0),
        demoPerformance: demoByStatus
          .map((row) => ({ status: row.status.replaceAll("_", " "), count: row._count._all }))
          .filter((row) => row.count > 0),
        followUpPerformance: [
          { status: "Completed", count: completedTasks },
          { status: "Pending", count: pendingTasks },
          { status: "Cancelled", count: cancelledTasks },
        ].filter((row) => row.count > 0),
      },
      definitions: {
        conversionRate: "Converted (WON) leads divided by assigned leads created in the selected period.",
        followUpCompletion: "Completed follow-up tasks divided by completed plus pending follow-up tasks in the selected period.",
        demoCompletion: "Completed demos divided by all demo requests created in the selected period.",
        stageDuration: "Average elapsed time from lead creation to first executive-logged CONTACTED or QUALIFIED activity (omitted when sample size is zero).",
      },
    };
  });
}
