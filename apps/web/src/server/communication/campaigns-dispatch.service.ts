import "server-only";
import { randomUUID } from "node:crypto";
import { escapeCsvFormulaCell } from "@arclivo/communication/analytics";
import {
  estimateBatchCostMinor,
  tryReserveCommunicationBudget,
} from "@arclivo/communication/billing";
import {
  assertValidCampaignTransition,
  buildCampaignSnapshotHash,
  requiresCampaignApproval,
} from "@arclivo/communication/campaigns";
import {
  evaluateRetryPolicy,
  resolveMonotonicDeliveryStatus,
} from "@arclivo/communication/delivery";
import {
  assertErpEventSafeToNotify,
  type ErpOutboxEventType,
} from "@arclivo/communication/policies";
import { evaluateQuietHoursWindow } from "@arclivo/communication/scheduling";
import { budgetConfigSchema, createCampaignSchema } from "@arclivo/communication/schemas";
import { renderResponsiveEmailHtml, renderSafeTemplate } from "@arclivo/communication/templates";
import type {
  CommCampaignStatus,
  CommChannelType,
  CommPurpose,
} from "@arclivo/communication/types";
import { $Enums, getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { z } from "zod";
import {
  CommunicationServiceError,
  fromPrismaDeliveryStatus,
  fromPrismaPurpose,
  invalidateCommunicationCaches,
  publishRealtimeCommunicationEvent,
  recordCommunicationAudit,
  runCommunicationTransaction,
  toPrismaCampaignStatus,
  toPrismaChannel,
  toPrismaDeliveryStatus,
  toPrismaFailureClass,
  toPrismaProviderType,
  toPrismaPurpose,
} from "./communication-auth";
import { loadRuntimeProviderAdapterInTx } from "./provider-adapters.service";
export { enqueueCommunicationOutboxEventInTx } from "./outbox-writer";
import {
  resolveAudienceEligibilityInTx,
  seedBuiltInTemplatesInTx,
} from "./templates-consent.service";

function serializeBigIntFields<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_k, v) => (typeof v === "bigint" ? v.toString() : v)),
  ) as T;
}

function fromPrismaCampaignStatus(status: string): CommCampaignStatus {
  if (status === "SENDING" || status === "QUEUED") return "DISPATCHING";
  if (status === "PARTIALLY_COMPLETED") return "PARTIALLY_FAILED";
  return status as CommCampaignStatus;
}

function currentMonthPeriodKey(date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function getCommunicationDashboardMetrics() {
  return runCommunicationTransaction(
    ["school.communication.view", "communication.view"],
    async (tx, scope) => {
      const periodKey = currentMonthPeriodKey();
      const [
        outboundStats,
        campaignsCount,
        unreadInboxCount,
        announcementsCount,
        providers,
        budgets,
        usage,
        outboxPending,
      ] = await Promise.all([
        tx.outboundMessage.groupBy({
          by: ["status"],
          where: { schoolId: scope.schoolId },
          _count: { _all: true },
        }),
        tx.communicationCampaign.count({ where: { schoolId: scope.schoolId } }),
        tx.communicationConversation.aggregate({
          where: {
            schoolId: scope.schoolId,
            status: { in: ["OPEN", "AWAITING_REPLY", "PENDING"] },
          },
          _sum: { unreadCount: true },
          _count: { _all: true },
        }),
        tx.schoolAnnouncement.count({ where: { schoolId: scope.schoolId, status: "PUBLISHED" } }),
        tx.communicationProviderAccount.findMany({
          where: { schoolId: scope.schoolId, isActive: true },
          select: {
            id: true,
            channel: true,
            provider: true,
            healthStatus: true,
            accountLabel: true,
          },
        }),
        tx.communicationBudget.findMany({
          where: { schoolId: scope.schoolId, billingPeriod: periodKey },
        }),
        tx.communicationUsage.findMany({
          where: { schoolId: scope.schoolId, billingPeriod: periodKey },
        }),
        tx.communicationOutboxEvent.count({
          where: { schoolId: scope.schoolId, status: "PENDING" },
        }),
      ]);

      const countByStatus = new Map(outboundStats.map((s) => [s.status, s._count._all]));
      const totalOutbound = outboundStats.reduce((sum, s) => sum + s._count._all, 0);
      const deliveredCount =
        (countByStatus.get("DELIVERED") ?? 0) + (countByStatus.get("READ") ?? 0);
      const failedCount = countByStatus.get("FAILED") ?? 0;

      const totalMonthlyCapMinor = budgets.reduce((s, b) => s + b.monthlyLimitMinor, 0n);
      const totalSpentMinor = usage.reduce(
        (s, u) => s + u.actualCostMinor + u.reservedCostMinor,
        0n,
      );

      return serializeBigIntFields({
        totalOutbound,
        deliveredCount,
        failedCount,
        deliveryRatePercent:
          totalOutbound > 0 ? Math.round((deliveredCount / totalOutbound) * 1000) / 10 : null,
        campaignsCount,
        openConversations: unreadInboxCount._count._all,
        unreadInboxMessages: unreadInboxCount._sum.unreadCount ?? 0,
        publishedAnnouncements: announcementsCount,
        outboxPending,
        providers,
        budgetSummary: {
          billingPeriod: periodKey,
          monthlyBudgetMinor: totalMonthlyCapMinor,
          spentAndReservedMinor: totalSpentMinor,
          currency: budgets[0]?.currency ?? "INR",
        },
        usageByChannel: usage,
      });
    },
    { requireFeatureKey: "communication", allowSuspendedSchoolReadOnly: true },
  );
}

export async function upsertBudgetPolicy(rawInput: unknown) {
  const input = budgetConfigSchema.parse(rawInput);
  return runCommunicationTransaction(
    ["school.communication.budgets.manage", "communication.manage"],
    async (tx, scope) => {
      const existing = await tx.communicationBudget.findFirst({
        where: {
          schoolId: scope.schoolId,
          branchId: scope.activeBranchId ?? null,
          channel: null,
          billingPeriod: input.monthKey,
        },
      });
      const budget = existing
        ? await tx.communicationBudget.update({
            where: { id: existing.id },
            data: {
              monthlyLimitMinor: BigInt(input.monthlyBudgetMinor),
              dailyLimitMinor: BigInt(Math.floor(input.monthlyBudgetMinor / 25)),
              monthlyMessageCap: input.dailyMessageLimit * 30,
              currency: input.currency.toUpperCase(),
            },
          })
        : await tx.communicationBudget.create({
            data: {
              id: randomUUID(),
              schoolId: scope.schoolId,
              branchId: scope.activeBranchId ?? null,
              channel: null,
              billingPeriod: input.monthKey,
              monthlyLimitMinor: BigInt(input.monthlyBudgetMinor),
              dailyLimitMinor: BigInt(Math.floor(input.monthlyBudgetMinor / 25)),
              monthlyMessageCap: input.dailyMessageLimit * 30,
              currency: input.currency.toUpperCase(),
            },
          });

      await recordCommunicationAudit(tx, scope, {
        action: "communication.budget.updated",
        entityType: "CommunicationBudget",
        entityId: budget.id,
        metadata: { monthKey: input.monthKey, monthlyBudgetMinor: input.monthlyBudgetMinor },
      });
      return serializeBigIntFields(budget);
    },
    { requireFeatureKey: "communication" },
  );
}

export async function reserveCommunicationBudgetInTx(
  tx: Prisma.TransactionClient,
  input: {
    schoolId: string;
    channel: CommChannelType;
    purpose: CommPurpose;
    requestedUnits: number;
    requestedCostMinor: number;
  },
): Promise<{ approved: boolean; reason: string }> {
  const period = currentMonthPeriodKey();
  const [budget, usage] = await Promise.all([
    tx.communicationBudget.findFirst({
      where: { schoolId: input.schoolId, billingPeriod: period, channel: null },
    }),
    tx.communicationUsage.findFirst({
      where: {
        schoolId: input.schoolId,
        channel: toPrismaChannel(input.channel),
        billingPeriod: period,
      },
    }),
  ]);

  const monthlyBudgetMinor = budget ? budget.monthlyLimitMinor : 500_000n;
  const dailyLimit = budget ? Math.max(50, Math.floor(budget.monthlyMessageCap / 30)) : 5000;
  const spentMinor = usage?.actualCostMinor ?? 0n;
  const reservedMinor = usage?.reservedCostMinor ?? 0n;
  const dailySentCount = usage?.sentCount ?? 0;

  const decision = tryReserveCommunicationBudget({
    budget: {
      monthlyBudgetMinor,
      spentMinor,
      reservedMinor,
      dailyLimit,
      dailySentCount,
    },
    requestedUnits: input.requestedUnits,
    requestedCostMinor: BigInt(Math.max(0, input.requestedCostMinor)),
    isEmergency: input.purpose === "EMERGENCY",
  });

  if (!decision.approved) {
    return { approved: false, reason: decision.reason };
  }

  if (usage) {
    await tx.communicationUsage.update({
      where: { id: usage.id },
      data: {
        sentCount: { increment: input.requestedUnits },
        reservedCostMinor: { increment: BigInt(Math.max(0, input.requestedCostMinor)) },
      },
    });
  } else {
    await tx.communicationUsage.create({
      data: {
        id: randomUUID(),
        schoolId: input.schoolId,
        channel: toPrismaChannel(input.channel),
        billingPeriod: period,
        sentCount: input.requestedUnits,
        reservedCostMinor: BigInt(Math.max(0, input.requestedCostMinor)),
        actualCostMinor: 0n,
        currency: "INR",
      },
    });
  }

  return { approved: true, reason: decision.reason };
}

export async function dispatchSingleOutboundInTx(
  tx: Prisma.TransactionClient,
  input: {
    schoolId: string;
    branchId?: string | null;
    channel: CommChannelType;
    purpose: CommPurpose;
    recipientAddress: string;
    recipientName?: string;
    recipientUserId?: string;
    studentId?: string;
    subject?: string;
    bodyText: string;
    templateCode?: string;
    templateVariables?: Record<string, string>;
    idempotencyKey: string;
    createdByUserId?: string;
    conversationId?: string;
    lastInboundAt?: Date | null;
  },
) {
  const existing = await tx.outboundMessage.findUnique({
    where: {
      schoolId_idempotencyKey: { schoolId: input.schoolId, idempotencyKey: input.idempotencyKey },
    },
  });
  if (existing) {
    return serializeBigIntFields(existing);
  }

  const normalizedDest = input.recipientAddress.trim();
  const suppressed = await tx.communicationSuppression.findFirst({
    where: {
      schoolId: input.schoolId,
      channel: toPrismaChannel(input.channel),
      endpoint: normalizedDest.toLowerCase(),
      isActive: true,
    },
  });

  const channelCfg = await tx.communicationChannelConfig.findFirst({
    where: { schoolId: input.schoolId, channel: toPrismaChannel(input.channel) },
  });

  const messageId = randomUUID();
  if (suppressed && input.purpose !== "EMERGENCY") {
    const blocked = await tx.outboundMessage.create({
      data: {
        id: messageId,
        schoolId: input.schoolId,
        conversationId: input.conversationId ?? null,
        channel: toPrismaChannel(input.channel),
        purpose: toPrismaPurpose(input.purpose),
        recipientAddress: normalizedDest,
        subject: input.subject ?? null,
        bodyText: input.bodyText,
        status: "SUPPRESSED",
        isSimulated: false,
        idempotencyKey: input.idempotencyKey,
        createdByUserId: input.createdByUserId ?? null,
      },
    });
    return serializeBigIntFields(blocked);
  }

  const quietEval = evaluateQuietHoursWindow({
    purpose: input.purpose,
    config: {
      timezone: channelCfg?.timezone ?? "Asia/Kolkata",
      quietStartHour: channelCfg?.quietHoursStart ?? undefined,
      quietEndHour: channelCfg?.quietHoursEnd ?? undefined,
    },
  });

  const est = estimateBatchCostMinor({
    channel: input.channel,
    purpose: input.purpose,
    recipientCount: 1,
  });

  const budgetReservation = await reserveCommunicationBudgetInTx(tx, {
    schoolId: input.schoolId,
    channel: input.channel,
    purpose: input.purpose,
    requestedUnits: 1,
    requestedCostMinor: est.totalEstimatedMinor,
  });

  if (!budgetReservation.approved) {
    const budgetFailed = await tx.outboundMessage.create({
      data: {
        id: messageId,
        schoolId: input.schoolId,
        conversationId: input.conversationId ?? null,
        channel: toPrismaChannel(input.channel),
        purpose: toPrismaPurpose(input.purpose),
        recipientAddress: normalizedDest,
        subject: input.subject ?? null,
        bodyText: input.bodyText,
        status: "FAILED",
        isSimulated: false,
        idempotencyKey: input.idempotencyKey,
        createdByUserId: input.createdByUserId ?? null,
      },
    });
    await tx.messageDeliveryAttempt.create({
      data: {
        id: randomUUID(),
        schoolId: input.schoolId,
        outboundMessageId: budgetFailed.id,
        attemptNumber: 1,
        status: "FAILED",
        failureClass: "BUDGET_EXHAUSTED",
        errorCode: "BUDGET_EXHAUSTED",
        errorMessage: budgetReservation.reason.slice(0, 390),
      },
    });
    return serializeBigIntFields(budgetFailed);
  }

  const { providerAccountId, adapter } = await loadRuntimeProviderAdapterInTx(
    tx,
    input.schoolId,
    input.channel,
  );

  // If paused by quiet hours, store QUEUED instead of dispatching externally right now
  if (!quietEval.allowedNow) {
    const deferred = await tx.outboundMessage.create({
      data: {
        id: messageId,
        schoolId: input.schoolId,
        providerAccountId,
        conversationId: input.conversationId ?? null,
        channel: toPrismaChannel(input.channel),
        purpose: toPrismaPurpose(input.purpose),
        recipientAddress: normalizedDest,
        subject: input.subject ?? null,
        bodyText: input.bodyText,
        status: "QUEUED",
        isSimulated: false,
        idempotencyKey: input.idempotencyKey,
        createdByUserId: input.createdByUserId ?? null,
      },
    });
    return serializeBigIntFields(deferred);
  }

  let bodyHtml: string | undefined;
  if (input.channel === "EMAIL") {
    bodyHtml = renderResponsiveEmailHtml({
      schoolName: channelCfg?.displayName ?? "Arclivo School Cloud",
      subject: input.subject ?? "School Communication",
      bodyText: input.bodyText,
    });
  }

  let pushMeta: Record<string, string> | undefined;
  if (input.lastInboundAt) {
    pushMeta = { lastInboundAtIso: input.lastInboundAt.toISOString() };
  }
  if (input.channel === "WEB_PUSH" && input.recipientUserId) {
    const sub = await tx.pushSubscription.findFirst({
      where: { schoolId: input.schoolId, userId: input.recipientUserId, isActive: true },
    });
    if (sub) {
      pushMeta = { ...(pushMeta ?? {}), p256dh: sub.p256dhKey, auth: sub.authSecret };
    }
  }

  const sendRes = await adapter.sendMessage({
    schoolId: input.schoolId,
    messageId,
    idempotencyKey: input.idempotencyKey,
    channel: input.channel,
    purpose: input.purpose,
    recipientAddress: normalizedDest,
    recipientName: input.recipientName,
    subject: input.subject,
    bodyText: input.bodyText,
    bodyHtml,
    templateCode: input.templateCode,
    templateVariables: input.templateVariables,
    metadata: pushMeta,
  });

  const finalStatus = toPrismaDeliveryStatus(sendRes.status);
  const saved = await tx.outboundMessage.create({
    data: {
      id: messageId,
      schoolId: input.schoolId,
      providerAccountId,
      conversationId: input.conversationId ?? null,
      channel: toPrismaChannel(input.channel),
      purpose: toPrismaPurpose(input.purpose),
      recipientAddress: normalizedDest,
      subject: input.subject ?? null,
      bodyText: input.bodyText,
      providerMessageId: sendRes.providerMessageId,
      status: finalStatus,
      isSimulated: sendRes.simulated,
      idempotencyKey: input.idempotencyKey,
      createdByUserId: input.createdByUserId ?? null,
      sentAt: sendRes.accepted ? new Date() : null,
      deliveredAt: finalStatus === "DELIVERED" ? new Date() : null,
    },
  });

  await tx.messageDeliveryAttempt.create({
    data: {
      id: randomUUID(),
      schoolId: input.schoolId,
      outboundMessageId: saved.id,
      attemptNumber: 1,
      status: finalStatus,
      failureClass: toPrismaFailureClass(sendRes.failureClass),
      errorCode: sendRes.errorCode ?? null,
      errorMessage: sendRes.errorMessage?.slice(0, 390) ?? null,
    },
  });

  await tx.messageStatusEvent.create({
    data: {
      id: randomUUID(),
      schoolId: input.schoolId,
      outboundMessageId: saved.id,
      status: finalStatus,
      rawEventType: sendRes.simulated ? "SANDBOX_DISPATCH" : "PROVIDER_DISPATCH",
      eventTimestamp: new Date(),
    },
  });

  await tx.communicationCostRecord.create({
    data: {
      id: randomUUID(),
      schoolId: input.schoolId,
      outboundMessageId: saved.id,
      channel: toPrismaChannel(input.channel),
      provider: toPrismaProviderType(adapter.providerType),
      costStatus: sendRes.simulated ? "SIMULATED" : sendRes.accepted ? "ESTIMATED" : "NONE",
      estimatedMinor: BigInt(est.unitCostMinor),
      confirmedMinor: BigInt(
        sendRes.accepted ? (sendRes.estimatedCostMinor ?? est.unitCostMinor) : 0,
      ),
      currency: sendRes.currency ?? "INR",
    },
  });

  if (input.channel === "IN_APP" && input.recipientUserId) {
    await tx.schoolNotification.create({
      data: {
        id: randomUUID(),
        schoolId: input.schoolId,
        branchId: input.branchId ?? null,
        recipientUserId: input.recipientUserId,
        category: "communication",
        severity: input.purpose === "EMERGENCY" ? "CRITICAL" : "INFO",
        title: (input.subject ?? "School Message").slice(0, 195),
        body: input.bodyText.slice(0, 795),
        actionHref: "/portal/communication",
        entityType: "OutboundMessage",
        entityId: saved.id,
        dedupeKey: `comm:${input.idempotencyKey}`.slice(0, 155),
      },
    });
  }

  return serializeBigIntFields(saved);
}

export async function listCampaigns() {
  return runCommunicationTransaction(
    ["school.communication.view", "communication.view"],
    async (tx, scope) => {
      const campaigns = await tx.communicationCampaign.findMany({
        where: { schoolId: scope.schoolId },
        include: {
          approvals: { orderBy: { decidedAt: "desc" }, take: 3 },
          _count: { select: { recipients: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      });
      return serializeBigIntFields(campaigns);
    },
    { requireFeatureKey: "communication", allowSuspendedSchoolReadOnly: true },
  );
}

export async function createCampaignDraft(rawInput: unknown) {
  const parsed = createCampaignSchema.parse(rawInput);
  const res = await runCommunicationTransaction(
    ["school.communication.send", "school.communication.send_bulk", "communication.send"],
    async (tx, scope) => {
      const eligibility = await resolveAudienceEligibilityInTx(tx, scope, {
        scope: parsed.targetFilters.scope,
        channel: parsed.channel,
        purpose: parsed.purpose,
        businessEventKey: `campaign:${Date.now()}`,
        branchId: parsed.targetFilters.branchId,
        studentIds: parsed.targetFilters.studentIds,
        employeeIds: parsed.targetFilters.employeeIds,
        requiresStudentContextSplit: parsed.targetFilters.requiresStudentContextSplit,
        templateText: parsed.bodyText,
      });

      const needsApproval =
        parsed.requiresApproval ??
        requiresCampaignApproval({
          recipientCount: eligibility.eligibleCount,
          purpose: parsed.purpose,
          scope: parsed.targetFilters.scope,
        });

      const campaignId = randomUUID();
      const snapshotHash = buildCampaignSnapshotHash({
        schoolId: scope.schoolId,
        campaignId,
        channel: parsed.channel,
        purpose: parsed.purpose,
        templateVersionId: parsed.templateVersionId ?? null,
        subject: parsed.subject ?? null,
        bodyText: parsed.bodyText,
        targetFilterJson: parsed.targetFilters,
        eligibleCount: eligibility.eligibleCount,
      });

      const initialStatus: CommCampaignStatus = needsApproval
        ? "PENDING_APPROVAL"
        : parsed.scheduledForIso
          ? "SCHEDULED"
          : "APPROVED";

      const campaign = await tx.communicationCampaign.create({
        data: {
          id: campaignId,
          schoolId: scope.schoolId,
          branchId: parsed.targetFilters.branchId ?? scope.activeBranchId ?? null,
          academicSessionId: scope.activeAcademicSessionId ?? null,
          code: `CMP-${Date.now().toString(36).toUpperCase()}`,
          title: parsed.title,
          purpose: toPrismaPurpose(parsed.purpose),
          channel: toPrismaChannel(parsed.channel),
          templateId: parsed.templateId ?? null,
          templateVersionId: parsed.templateVersionId ?? null,
          customSubject: parsed.subject ?? null,
          customBody: parsed.bodyText,
          snapshotHash,
          estimatedCostMinor: BigInt(eligibility.costEstimate.totalEstimatedMinor),
          currency: eligibility.costEstimate.currency,
          status: toPrismaCampaignStatus(initialStatus),
          isEmergency: parsed.purpose === "EMERGENCY",
          scheduledFor: parsed.scheduledForIso ? new Date(parsed.scheduledForIso) : null,
          createdByUserId: scope.actorId,
          idempotencyKey: `cmp:${campaignId}`,
        },
      });

      if (eligibility.eligibleRecipients.length > 0) {
        await tx.campaignRecipient.createMany({
          data: eligibility.eligibleRecipients.map((r) => ({
            id: randomUUID(),
            schoolId: scope.schoolId,
            campaignId: campaign.id,
            recipientType: r.studentId ? "GUARDIAN" : "STAFF",
            recipientId: r.recipientUserId ?? r.studentId ?? randomUUID(),
            studentId: r.studentId ?? null,
            destinationAddress: r.normalizedAddress,
            dedupeHash: r.dedupeHash,
            renderedPreview: parsed.bodyText,
            deliveryStatus: "PENDING",
          })),
          skipDuplicates: true,
        });
      }

      if (parsed.scheduledForIso) {
        await tx.scheduledCommunication.create({
          data: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            branchId: campaign.branchId,
            campaignId: campaign.id,
            timezone: scope.timezone,
            scheduledFor: new Date(parsed.scheduledForIso),
            status: "SCHEDULED",
          },
        });
      }

      await recordCommunicationAudit(tx, scope, {
        action: "communication.campaign.created",
        entityType: "CommunicationCampaign",
        entityId: campaign.id,
        metadata: {
          channel: parsed.channel,
          eligibleCount: eligibility.eligibleCount,
          needsApproval,
        },
      });

      return serializeBigIntFields({
        campaign,
        eligibilitySummary: {
          eligibleCount: eligibility.eligibleCount,
          deduplicatedCount: eligibility.deduplicatedCount,
          excludedCount: eligibility.excludedCount,
          costEstimate: eligibility.costEstimate,
        },
      });
    },
    { requireFeatureKey: "communication", allowTeacherAssignedScope: true },
  );
  await invalidateCommunicationCaches(res.campaign.schoolId);
  return res;
}

export async function approveOrCancelCampaign(
  campaignId: string,
  decision: "APPROVED" | "REJECTED" | "CANCELLED",
  reason?: string,
) {
  const perm =
    decision === "CANCELLED"
      ? ["school.communication.cancel", "communication.manage"]
      : ["school.communication.approve", "communication.manage"];

  return runCommunicationTransaction(
    perm,
    async (tx, scope) => {
      const campaign = await tx.communicationCampaign.findFirst({
        where: { id: z.uuid().parse(campaignId), schoolId: scope.schoolId },
        include: { _count: { select: { recipients: true } } },
      });
      if (!campaign) {
        throw new CommunicationServiceError("Campaign not found.", 404, "CAMPAIGN_NOT_FOUND");
      }

      const currentStatus = fromPrismaCampaignStatus(campaign.status);
      const nextStatus: CommCampaignStatus =
        decision === "CANCELLED"
          ? "CANCELLED"
          : decision === "REJECTED"
            ? "DRAFT"
            : campaign.scheduledFor
              ? "SCHEDULED"
              : "APPROVED";

      assertValidCampaignTransition(currentStatus, nextStatus);

      const expectedHash = buildCampaignSnapshotHash({
        schoolId: scope.schoolId,
        campaignId: campaign.id,
        channel: campaign.channel as CommChannelType,
        purpose: fromPrismaPurpose(campaign.purpose),
        templateVersionId: campaign.templateVersionId,
        subject: campaign.customSubject,
        bodyText: campaign.customBody ?? "",
        targetFilterJson: {},
        eligibleCount: campaign._count.recipients,
      });

      if (decision === "APPROVED" && campaign.snapshotHash) {
        // Record exact snapshotHash bound to approval
        await tx.campaignApproval.create({
          data: {
            id: randomUUID(),
            schoolId: scope.schoolId,
            campaignId: campaign.id,
            snapshotHash: campaign.snapshotHash ?? expectedHash,
            decision: "APPROVED",
            reason: reason ?? null,
            approverUserId: scope.actorId,
          },
        });
      }

      if (decision === "CANCELLED") {
        await tx.scheduledCommunication.updateMany({
          where: { schoolId: scope.schoolId, campaignId: campaign.id, status: "SCHEDULED" },
          data: { status: "CANCELLED", cancelledAt: new Date() },
        });
      }

      const updated = await tx.communicationCampaign.update({
        where: { id: campaign.id },
        data: { status: toPrismaCampaignStatus(nextStatus) },
      });

      await recordCommunicationAudit(tx, scope, {
        action: `communication.campaign.${decision.toLowerCase()}`,
        entityType: "CommunicationCampaign",
        entityId: campaign.id,
        metadata: { decision, nextStatus },
      });

      return serializeBigIntFields(updated);
    },
    { requireFeatureKey: "communication" },
  );
}

export async function dispatchCampaignNow(campaignId: string) {
  return runCommunicationTransaction(
    ["school.communication.send", "school.communication.send_bulk", "communication.send"],
    async (tx, scope) => {
      const campaign = await tx.communicationCampaign.findFirst({
        where: { id: z.uuid().parse(campaignId), schoolId: scope.schoolId },
        include: { recipients: { where: { deliveryStatus: "PENDING" } } },
      });
      if (!campaign) {
        throw new CommunicationServiceError("Campaign not found.", 404, "CAMPAIGN_NOT_FOUND");
      }
      const status = fromPrismaCampaignStatus(campaign.status);
      if (status !== "APPROVED" && status !== "SCHEDULED" && status !== "DRAFT") {
        throw new CommunicationServiceError(
          `Campaign status ${campaign.status} is not eligible for dispatch.`,
          409,
          "CAMPAIGN_NOT_DISPATCHABLE",
        );
      }

      if (status === "DRAFT") {
        const needsApproval = requiresCampaignApproval({
          recipientCount: campaign.recipients.length,
          purpose: fromPrismaPurpose(campaign.purpose),
          scope: "CLASS",
        });
        if (needsApproval) {
          throw new CommunicationServiceError(
            "Campaign exceeds approval threshold and must be approved before dispatch.",
            409,
            "APPROVAL_REQUIRED",
          );
        }
      }

      await tx.communicationCampaign.update({
        where: { id: campaign.id },
        data: { status: "SENDING" },
      });

      const linkedTemplate = campaign.templateId
        ? await tx.messageTemplate.findFirst({
            where: { id: campaign.templateId, schoolId: scope.schoolId, status: "APPROVED" },
            select: { code: true },
          })
        : null;

      let sent = 0;
      let failed = 0;
      for (const rec of campaign.recipients) {
        const msg = await dispatchSingleOutboundInTx(tx, {
          schoolId: scope.schoolId,
          branchId: campaign.branchId,
          channel: campaign.channel as CommChannelType,
          purpose: fromPrismaPurpose(campaign.purpose),
          recipientAddress: rec.destinationAddress,
          subject: campaign.customSubject ?? campaign.title,
          bodyText: rec.renderedPreview,
          templateCode: linkedTemplate?.code,
          idempotencyKey: `cmp:${campaign.id}:rec:${rec.id}`,
          createdByUserId: scope.actorId,
        });
        const nextRecStatus = (msg as { status: string }).status;
        await tx.campaignRecipient.update({
          where: { id: rec.id },
          data: {
            deliveryStatus: nextRecStatus as $Enums.CommDeliveryStatus,
            outboundMessageId: (msg as { id: string }).id,
          },
        });
        if (nextRecStatus === "FAILED" || nextRecStatus === "SUPPRESSED") failed += 1;
        else sent += 1;
      }

      const finalStatus = failed === 0 ? "COMPLETED" : sent > 0 ? "PARTIALLY_COMPLETED" : "FAILED";
      const completed = await tx.communicationCampaign.update({
        where: { id: campaign.id },
        data: { status: finalStatus },
      });

      return serializeBigIntFields({
        campaign: completed,
        dispatchedCount: sent,
        failedCount: failed,
      });
    },
    { requireFeatureKey: "communication", allowTeacherAssignedScope: true },
  );
}

const EVENT_TEMPLATE_MAP: Record<
  ErpOutboxEventType,
  { channel: CommChannelType; purpose: CommPurpose; templateCode: string; subject: string }
> = {
  "student.attendance.confirmed_absent": {
    channel: "WHATSAPP",
    purpose: "ATTENDANCE",
    templateCode: "attendance.absent_alert.en",
    subject: "Confirmed Student Absence Notice",
  },
  "student.attendance.corrected": {
    channel: "WHATSAPP",
    purpose: "ATTENDANCE",
    templateCode: "attendance.correction_notice.en",
    subject: "Attendance Correction Notice",
  },
  "finance.invoice.issued": {
    channel: "EMAIL",
    purpose: "FEE_FINANCE",
    templateCode: "fee.invoice_issued.en",
    subject: "Fee Invoice Issued",
  },
  "finance.fee.overdue": {
    channel: "WHATSAPP",
    purpose: "FEE_FINANCE",
    templateCode: "fee.reminder_due.en",
    subject: "Fee Due Reminder",
  },
  "finance.payment.verified": {
    channel: "WHATSAPP",
    purpose: "FEE_FINANCE",
    templateCode: "fee.payment_receipt.en",
    subject: "Verified Fee Payment Receipt",
  },
  "payroll.payslip.published": {
    channel: "EMAIL",
    purpose: "FEE_FINANCE",
    templateCode: "payroll.payslip_available.en",
    subject: "Approved Payslip Available",
  },
  "exam.schedule.published": {
    channel: "WHATSAPP",
    purpose: "EXAM_RESULT",
    templateCode: "exam.schedule_published.en",
    subject: "Examination Timetable Published",
  },
  "exam.result.published": {
    channel: "EMAIL",
    purpose: "EXAM_RESULT",
    templateCode: "exam.result_published.en",
    subject: "Published Examination Result",
  },
  "lms.homework.published": {
    channel: "WHATSAPP",
    purpose: "LMS_HOMEWORK",
    templateCode: "lms.homework_assigned.en",
    subject: "New Homework Assigned",
  },
  "lms.feedback.published": {
    channel: "IN_APP",
    purpose: "LMS_HOMEWORK",
    templateCode: "lms.submission_graded.en",
    subject: "Assignment Feedback Published",
  },
  "lms.quiz.published": {
    channel: "IN_APP",
    purpose: "LMS_HOMEWORK",
    templateCode: "lms.quiz_published.en",
    subject: "Quiz Available",
  },
  "lms.assignment.published": {
    channel: "IN_APP",
    purpose: "LMS_HOMEWORK",
    templateCode: "lms.assignment_due_tomorrow.en",
    subject: "New Assignment Published",
  },
  "transport.student.boarded": {
    channel: "WHATSAPP",
    purpose: "OPERATIONS_TRANSPORT",
    templateCode: "transport.student_boarded.en",
    subject: "Student Bus Boarding Alert",
  },
  "transport.student.dropped": {
    channel: "WHATSAPP",
    purpose: "OPERATIONS_TRANSPORT",
    templateCode: "transport.student_dropped.en",
    subject: "Student Bus Drop Alert",
  },
  "library.loan.overdue": {
    channel: "WHATSAPP",
    purpose: "OPERATIONS_TRANSPORT",
    templateCode: "library.book_overdue.en",
    subject: "Overdue Library Book Reminder",
  },
  "hostel.leave.approved": {
    channel: "WHATSAPP",
    purpose: "OPERATIONS_TRANSPORT",
    templateCode: "hostel.leave_approved.en",
    subject: "Hostel Gate Pass Approved",
  },
  "employee.leave.approved": {
    channel: "IN_APP",
    purpose: "GENERAL_SUPPORT",
    templateCode: "hr.leave_approved.en",
    subject: "Employee Leave Decision",
  },
  "inventory.stocktake.approved": {
    channel: "IN_APP",
    purpose: "GENERAL_SUPPORT",
    templateCode: "inventory.stocktake_approved.en",
    subject: "Inventory stocktake approved",
  },
  "admission.confirmed": {
    channel: "WHATSAPP",
    purpose: "ANNOUNCEMENT",
    templateCode: "admission.confirmed.en",
    subject: "Admission Confirmed",
  },
};

export async function processOutboxEventsForSchoolInTx(
  tx: Prisma.TransactionClient,
  schoolId: string,
  limit = 25,
) {
  await seedBuiltInTemplatesInTx(tx, schoolId);
  const events = await tx.communicationOutboxEvent.findMany({
    where: { schoolId, status: "PENDING", availableAt: { lte: new Date() } },
    orderBy: { createdAt: "asc" },
    take: limit,
  });

  const processed: Array<{ eventId: string; eventName: string; status: string }> = [];

  for (const evt of events) {
    const eventName = evt.eventName as ErpOutboxEventType;
    const payload = (evt.payloadJson ?? {}) as Record<string, unknown>;
    try {
      assertErpEventSafeToNotify({
        eventType: eventName,
        isAttendanceFinalized: payload.isAttendanceFinalized as boolean | undefined,
        isResultPublished: payload.isResultPublished as boolean | undefined,
        isPaymentVerified: payload.isPaymentVerified as boolean | undefined,
        isAssignmentPublished: payload.isAssignmentPublished as boolean | undefined,
        isStudentWithdrawn: payload.isStudentWithdrawn as boolean | undefined,
      });

      // Verified fee payment cancels pending scheduled fee reminder campaigns for the invoice!
      if (eventName === "finance.payment.verified" && typeof payload.invoiceId === "string") {
        await tx.scheduledCommunication.updateMany({
          where: {
            schoolId,
            status: "SCHEDULED",
            campaign: { purpose: "FEE_REMINDER" },
          },
          data: { status: "CANCELLED", cancelledAt: new Date() },
        });
      }

      const rule = EVENT_TEMPLATE_MAP[eventName];
      const dest = String(
        payload.recipientAddress ?? payload.recipientPhone ?? payload.recipientEmail ?? "",
      );
      if (rule && dest) {
        const template = await tx.messageTemplate.findFirst({
          where: { schoolId, code: rule.templateCode },
          include: {
            versions: {
              where: { status: "APPROVED" },
              orderBy: { versionNumber: "desc" },
              take: 1,
            },
          },
        });
        const tplBody = template?.versions[0]?.bodyTemplate ?? rule.subject;
        const stringVars: Record<string, string> = {};
        for (const [k, v] of Object.entries(payload)) {
          if (v !== null && v !== undefined) stringVars[k] = String(v);
        }
        const rendered = renderSafeTemplate({ templateText: tplBody, variables: stringVars });
        await dispatchSingleOutboundInTx(tx, {
          schoolId,
          branchId: evt.branchId,
          channel: (payload.channel as CommChannelType) ?? rule.channel,
          purpose: rule.purpose,
          recipientAddress: dest,
          recipientUserId:
            typeof payload.recipientUserId === "string" ? payload.recipientUserId : undefined,
          studentId: typeof payload.studentId === "string" ? payload.studentId : undefined,
          subject: rule.subject,
          bodyText: rendered.rendered,
          templateCode: rule.templateCode,
          templateVariables: stringVars,
          idempotencyKey: `outbox:${evt.idempotencyKey}`,
        });
      }

      await tx.communicationOutboxEvent.update({
        where: { id: evt.id },
        data: { status: "PROCESSED", processedAt: new Date(), attempts: { increment: 1 } },
      });

      // Fan-out allowlisted ERP domain events to active school automation triggers (Phase 26)
      await import("@/server/automation/workflow-runtime.service")
        .then((mod) =>
          mod.dispatchErpEventToActiveAutomationsInTx(tx, {
            schoolId,
            eventName: evt.eventName,
            aggregateId: evt.aggregateId,
            payload,
            actorId: typeof payload.actorId === "string" ? payload.actorId : schoolId,
            actorPermissions: new Set(["school.automation.view", "school.automation.execute"]),
            enabledFeatures: new Set(["automation", "communication"]),
            correlationId: `outbox:${evt.id}`,
          }),
        )
        .catch(() => []);

      processed.push({ eventId: evt.id, eventName: evt.eventName, status: "PROCESSED" });
    } catch (error) {
      await tx.communicationOutboxEvent.update({
        where: { id: evt.id },
        data: {
          status: "BLOCKED",
          attempts: { increment: 1 },
          lastError: error instanceof Error ? error.message.slice(0, 290) : "Blocked by ERP policy",
        },
      });
      processed.push({ eventId: evt.id, eventName: evt.eventName, status: "BLOCKED" });
    }
  }
  return processed;
}

export async function processCurrentSchoolOutbox() {
  return runCommunicationTransaction(
    ["school.communication.send", "communication.send"],
    async (tx, scope) => processOutboxEventsForSchoolInTx(tx, scope.schoolId),
    { requireFeatureKey: "communication" },
  );
}

export async function listDeliveryLogs(filters?: { status?: string; channel?: CommChannelType }) {
  return runCommunicationTransaction(
    ["school.communication.reports.view", "school.communication.view", "communication.view"],
    async (tx, scope) => {
      const messages = await tx.outboundMessage.findMany({
        where: {
          schoolId: scope.schoolId,
          ...(filters?.status ? { status: filters.status as $Enums.CommDeliveryStatus } : {}),
          ...(filters?.channel ? { channel: toPrismaChannel(filters.channel) } : {}),
        },
        include: {
          attempts: { orderBy: { attemptNumber: "desc" }, take: 2 },
          costRecords: { take: 1 },
        },
        orderBy: { createdAt: "desc" },
        take: 150,
      });
      return serializeBigIntFields(messages);
    },
    { requireFeatureKey: "communication", allowSuspendedSchoolReadOnly: true },
  );
}

export async function retryFailedOutboundMessage(outboundMessageId: string) {
  return runCommunicationTransaction(
    ["school.communication.send", "communication.send"],
    async (tx, scope) => {
      const msg = await tx.outboundMessage.findFirst({
        where: { id: z.uuid().parse(outboundMessageId), schoolId: scope.schoolId },
        include: { attempts: { orderBy: { attemptNumber: "desc" }, take: 1 } },
      });
      if (!msg) {
        throw new CommunicationServiceError(
          "Outbound message not found.",
          404,
          "MESSAGE_NOT_FOUND",
        );
      }
      const lastAttempt = msg.attempts[0];
      const retryEval = evaluateRetryPolicy({
        failureClass:
          lastAttempt?.failureClass === "PERMANENT_RECIPIENT"
            ? "PERMANENT_INVALID_RECIPIENT"
            : lastAttempt?.failureClass === "INVALID_CREDENTIALS"
              ? "AUTH_ERROR"
              : "TRANSIENT",
        attemptCount: (lastAttempt?.attemptNumber ?? 0) + 1,
      });
      if (!retryEval.shouldRetry) {
        throw new CommunicationServiceError(retryEval.reason, 409, "RETRY_NOT_ALLOWED");
      }

      const { adapter } = await loadRuntimeProviderAdapterInTx(
        tx,
        scope.schoolId,
        msg.channel as CommChannelType,
      );
      const result = await adapter.sendMessage({
        schoolId: scope.schoolId,
        messageId: msg.id,
        idempotencyKey: `${msg.idempotencyKey}:retry:${(lastAttempt?.attemptNumber ?? 0) + 1}`,
        channel: msg.channel as CommChannelType,
        purpose: fromPrismaPurpose(msg.purpose),
        recipientAddress: msg.recipientAddress,
        subject: msg.subject ?? undefined,
        bodyText: msg.bodyText,
      });

      const monotonic = resolveMonotonicDeliveryStatus(
        fromPrismaDeliveryStatus(msg.status),
        result.status,
      );

      await tx.messageDeliveryAttempt.create({
        data: {
          id: randomUUID(),
          schoolId: scope.schoolId,
          outboundMessageId: msg.id,
          attemptNumber: (lastAttempt?.attemptNumber ?? 0) + 1,
          status: toPrismaDeliveryStatus(result.status),
          failureClass: toPrismaFailureClass(result.failureClass),
          errorCode: result.errorCode ?? null,
          errorMessage: result.errorMessage?.slice(0, 390) ?? null,
        },
      });

      const updated = await tx.outboundMessage.update({
        where: { id: msg.id },
        data: {
          status: toPrismaDeliveryStatus(monotonic.nextStatus),
          providerMessageId: result.providerMessageId ?? msg.providerMessageId,
          sentAt: result.accepted ? new Date() : msg.sentAt,
        },
      });

      await publishRealtimeCommunicationEvent(scope.schoolId, {
        kind: "DELIVERY_STATUS",
        entityId: updated.id,
      });
      return serializeBigIntFields(updated);
    },
    { requireFeatureKey: "communication" },
  );
}

export async function exportDeliveryReportCsv() {
  return runCommunicationTransaction(
    ["school.communication.reports.export", "communication.manage"],
    async (tx, scope) => {
      const rows = await tx.outboundMessage.findMany({
        where: { schoolId: scope.schoolId },
        orderBy: { createdAt: "desc" },
        take: 1000,
      });
      const header = [
        "Message ID",
        "Channel",
        "Purpose",
        "Recipient",
        "Subject",
        "Status",
        "Simulated",
        "Created At",
      ]
        .map(escapeCsvFormulaCell)
        .join(",");
      const body = rows.map((r) =>
        [
          r.id,
          r.channel,
          r.purpose,
          r.recipientAddress,
          r.subject ?? "",
          r.status,
          r.isSimulated ? "YES" : "NO",
          r.createdAt.toISOString(),
        ]
          .map(escapeCsvFormulaCell)
          .join(","),
      );
      await recordCommunicationAudit(tx, scope, {
        action: "communication.reports.exported",
        entityType: "OutboundMessage",
        metadata: { exportedRows: rows.length },
      });
      return [header, ...body].join("\n");
    },
    { requireFeatureKey: "communication" },
  );
}

export async function dispatchBackgroundOutboxBatch(schoolId: string) {
  return withTenantTransaction(getPrismaClient(), { schoolId }, async (tx) =>
    processOutboxEventsForSchoolInTx(tx, schoolId),
  );
}
