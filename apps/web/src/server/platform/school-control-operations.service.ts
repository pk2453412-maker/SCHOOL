import "server-only";
import { randomUUID } from "node:crypto";
import { planVersionConfigurationSchema } from "@arclivo/billing";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import type { Prisma } from "@arclivo/database/client";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { z } from "zod";
import { invalidateDashboardCacheForSchool } from "@/server/dashboard/dashboard.service";
import { lockSchool, schoolControl } from "./school-control.service";
import { PlatformReportingError } from "./platform-reporting.service";

const reason = z.string().trim().min(5).max(500);
const blockedSchoolStates = ["SUSPENDED", "ARCHIVED", "INACTIVE"];
const currentSubscriptionStates = ["TRIALING", "ACTIVE", "PAST_DUE", "GRACE_PERIOD", "PENDING_PAYMENT"] as const;
const issue = (message: string): never => { throw new PlatformReportingError(message, "INVALID_INPUT"); };

export async function getSchoolSubscription(tx: Prisma.TransactionClient, schoolId: string) {
  const select = { planVersion: { select: { configuration: true, plan: { select: { code: true } } } } } as const;
  const orderBy = [{ createdAt: "desc" as const }, { id: "desc" as const }];
  return await tx.schoolSubscription.findFirst({
    where: { schoolId, status: { in: [...currentSubscriptionStates] } }, orderBy, include: select,
  }) ?? tx.schoolSubscription.findFirst({ where: { schoolId }, orderBy, include: select });
}

function isCurrent(subscription: Awaited<ReturnType<typeof getSchoolSubscription>>, now: Date) {
  if (!subscription || subscription.currentPeriodStart > now) return false;
  if (subscription.status === "TRIALING") return Boolean(subscription.trialEndsAt && subscription.trialEndsAt > now);
  if (subscription.status === "ACTIVE") return subscription.currentPeriodEnd > now;
  if (subscription.status === "GRACE_PERIOD") return Boolean(subscription.graceEndsAt && subscription.graceEndsAt > now);
  return false;
}

export function getSchoolSubscriptionPanel(actor: VerifiedPlatformActor, schoolId: string) {
  return schoolControl(actor, schoolId, "platform.subscriptions.view", async (tx, id) => {
    const subscription = await getSchoolSubscription(tx, id);
    const recent = subscription ? await tx.subscriptionEvent.findMany({
      where: { schoolId: id, subscriptionId: subscription.id }, orderBy: { createdAt: "desc" }, take: 10,
      select: { id: true, eventType: true, fromStatus: true, toStatus: true, createdAt: true },
    }) : [];
    return { subscription, events: recent };
  });
}

export async function changeSchoolTrial(actor: VerifiedPlatformActor, schoolId: string, input: unknown) {
  const parsed = z.discriminatedUnion("operation", [
    z.object({ operation: z.literal("extend"), days: z.coerce.number().int().min(1).max(365), reason }).strict(),
    z.object({ operation: z.literal("shorten"), days: z.coerce.number().int().min(1).max(365), reason }).strict(),
    z.object({ operation: z.literal("end"), reason, confirm: z.literal(true) }).strict(),
  ]).safeParse(input);
  if (!parsed.success) return issue("Enter a valid trial operation, duration, and reason.");
  const request = parsed.data;
  const result = await schoolControl(actor, schoolId, "platform.subscriptions.trials.manage", async (tx, id, membershipId) => {
    const school = await lockSchool(tx, id);
    if (blockedSchoolStates.includes(school.status)) return issue("Trials cannot change while this school is suspended, inactive or archived.");
    const trial = await getSchoolSubscription(tx, id);
    const now = new Date();
    if (trial?.status !== "TRIALING" || !trial.trialEndsAt || trial.trialEndsAt <= now) return issue("This school has no current trial.");
    const trialEnd = request.operation === "end" ? now :
      new Date(trial.trialEndsAt.getTime() + (request.operation === "extend" ? request.days : -request.days) * 86_400_000);
    if (request.operation !== "end" && (trialEnd <= now || trialEnd.getTime() - trial.currentPeriodStart.getTime() > 366 * 86_400_000)) {
      return issue("The new end date must be in the future and within 366 days of the trial start.");
    }
    const status = request.operation === "end" ? "EXPIRED" : "TRIALING";
    const updated = await tx.schoolSubscription.updateMany({ where: { id: trial.id, status: "TRIALING", trialEndsAt: trial.trialEndsAt },
      data: { trialEndsAt: trialEnd, renewalAt: trial.cancelAtPeriodEnd || status === "EXPIRED" ? null : trialEnd, status } });
    if (!updated.count) return issue("The trial changed. Refresh and try again.");
    const eventType = request.operation === "end" ? "TRIAL_ENDED" : request.operation === "extend" ? "TRIAL_EXTENDED" : "TRIAL_SHORTENED";
    await tx.subscriptionEvent.create({ data: { id: randomUUID(), schoolId: id, subscriptionId: trial.id, eventType,
      fromStatus: trial.status, toStatus: status, metadata: { previousEnd: trial.trialEndsAt.toISOString(), effectiveEnd: trialEnd.toISOString(), reason: request.reason } } });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: membershipId }, {
      action: "school.subscription." + eventType.toLowerCase(), entityType: "SchoolSubscription", entityId: trial.id,
      metadata: { schoolId: id, previousEnd: trial.trialEndsAt.toISOString(), effectiveEnd: trialEnd.toISOString(), reason: request.reason },
    });
    return { status, trialEndsAt: trialEnd };
  });
  await invalidateDashboardCacheForSchool(schoolId).catch(() => 0);
  return result;
}

const lifecycle = z.object({
  operation: z.enum(["suspend", "restore", "archive", "restore-archive"]),
  reason,
  category: z.enum(["subscription", "outstanding-payment", "administrative", "closure", "temporary-pause", "other"]).optional(),
  reviewDate: z.iso.date().or(z.literal("")).optional(),
  confirm: z.literal(true),
}).strict();

async function assertSafeToPause(tx: Prisma.TransactionClient, schoolId: string) {
  const [trips, pickups] = await Promise.all([
    tx.transportTrip.count({ where: { schoolId, status: { in: ["IN_PROGRESS", "DELAYED", "TEMPORARILY_STOPPED", "ASSISTANCE_REQUIRED"] } } }),
    tx.studentPickupRelease.count({ where: { schoolId, status: "REQUESTED" } }),
  ]);
  if (trips > 0 || pickups > 0) return issue("Complete active transport trips and pending student handovers in the school workspace before pausing access.");
}

export async function updateSchoolLifecycle(actor: VerifiedPlatformActor, schoolId: string, input: unknown) {
  const parsed = lifecycle.safeParse(input);
  if (!parsed.success) return issue("Review the impact and confirm this lifecycle action with a reason.");
  const { operation, reason: note, category, reviewDate } = parsed.data;
  if (operation === "suspend" && !category) return issue("Choose a suspension category.");
  const isArchive = operation === "archive" || operation === "restore-archive";
  const result = await schoolControl(actor, schoolId, isArchive ? "platform.schools.archive" : "platform.schools.suspend", async (tx, id, membershipId) => {
    const school = await lockSchool(tx, id);
    let status: "ACTIVE" | "TRIAL" | "SUSPENDED" | "ARCHIVED" | "INACTIVE";
    switch (operation) {
      case "suspend":
        if (!["ACTIVE", "TRIAL"].includes(school.status)) return issue("Only an active or trial school can be suspended.");
        await assertSafeToPause(tx, id);
        status = "SUSPENDED";
        break;
      case "restore": {
        if (!["SUSPENDED", "INACTIVE"].includes(school.status)) return issue("Select a suspended or inactive school.");
        const owners = await tx.schoolMembership.count({ where: {
          schoolId: id, status: "ACTIVE", membershipType: "SCHOOL_OWNER", user: { status: "ACTIVE" },
          roleAssignments: { some: { status: "ACTIVE", startsAt: { lte: new Date() }, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
            role: { key: "SCHOOL_OWNER", isActive: true, archivedAt: null } } },
        } });
        if (!owners) return issue("Restore the authorization of a school owner before reactivating the school.");
        const [subscription, branches, academic] = await Promise.all([
          getSchoolSubscription(tx, id),
          tx.branch.count({ where: { schoolId: id, isActive: true } }),
          tx.academicSession.count({ where: { schoolId: id, isCurrent: true, status: "ACTIVE" } }),
        ]);
        if (!branches || !academic) return issue("Configure an active branch and a current academic session before restoring access.");
        if (!isCurrent(subscription, new Date())) return issue("Review the trial or paid subscription before restoring school access.");
        status = subscription?.status === "TRIALING" ? "TRIAL" : "ACTIVE";
        break;
      }
      case "archive": {
        if (!["SUSPENDED", "INACTIVE", "PENDING", "DRAFT"].includes(school.status)) return issue("Pause and review an operating school before archiving it.");
        await assertSafeToPause(tx, id);
        const [invoices, payments, refunds, active] = await Promise.all([
          tx.billingInvoice.count({ where: { schoolId: id, status: { in: ["ISSUED","OVERDUE","PARTIALLY_PAID"] } } }),
          tx.billingPayment.count({ where: { schoolId: id, manual: { is: { status: "PENDING_VERIFICATION" } } } }),
          tx.billingRefund.count({ where: { schoolId: id, status: { in: ["REQUESTED","APPROVED","PROCESSING"] } } }),
          getSchoolSubscription(tx, id),
        ]);
        if (invoices || payments || refunds || isCurrent(active, new Date())) return issue("Resolve the current subscription and outstanding billing workflows before archiving.");
        status = "ARCHIVED";
        break;
      }
      case "restore-archive":
        if (school.status !== "ARCHIVED") return issue("Select an archived school.");
        status = "INACTIVE";
        break;
    }
    await tx.school.update({ where: { id }, data: { status } });
    const summary = { operation, reason: note, category: category ?? null, reviewDate: reviewDate ?? null, previousStatus: school.status,
      status, changedAt: new Date().toISOString() };
    await tx.$executeRaw`
      INSERT INTO company_school_management(school_id, lifecycle) VALUES (${id}::uuid,${JSON.stringify(summary)}::jsonb)
      ON CONFLICT (school_id) DO UPDATE SET lifecycle = EXCLUDED.lifecycle
    `;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: membershipId }, {
      action: "school.lifecycle." + operation, entityType: "School", entityId: id,
      metadata: { reason: note, previousStatus: school.status, status, category: category ?? "", reviewDate: reviewDate ?? "" },
    });
    return { id, status };
  });
  await invalidateDashboardCacheForSchool(schoolId).catch(() => 0);
  return result;
}

export function getSchoolLifecyclePanel(actor: VerifiedPlatformActor, schoolId: string) {
  return schoolControl(actor, schoolId, "platform.schools.view", async (tx, id) => {
    const [[state], subscription, branches, applications, domains, users, unpaid, tickets] = await Promise.all([
      tx.$queryRaw<Array<{ lifecycle: { operation?: string; reason?: string; reviewDate?: string; changedAt?: string } }>>`
        SELECT lifecycle FROM company_school_management WHERE school_id = ${id}::uuid
      `,
      getSchoolSubscription(tx, id), tx.branch.count({ where: { schoolId: id, isActive: true } }),
      tx.schoolApplicationRelease.count({ where: { schoolId: id, status: "PUBLISHED" } }),
      tx.domain.count({ where: { schoolId: id, isActive: true } }),
      tx.schoolMembership.count({ where: { schoolId: id, status: "ACTIVE" } }),
      tx.billingInvoice.count({ where: { schoolId: id, status: { in: ["ISSUED", "OVERDUE", "PARTIALLY_PAID"] } } }),
      tx.supportTicket.count({ where: { schoolId: id, status: { notIn: ["CLOSED", "RESOLVED", "CANCELLED"] } } }),
    ]);
    return { state: state?.lifecycle, subscription, branches, applications, domains, users, unpaid, tickets };
  });
}

export async function getBranchCapacity(tx: Prisma.TransactionClient, schoolId: string) {
  const subscription = await getSchoolSubscription(tx, schoolId);
  const parsed = planVersionConfigurationSchema.safeParse(subscription?.planVersion.configuration);
  const limit = parsed.success ? parsed.data.limits.branches : null;
  if (typeof limit === "string") {
    const active = await tx.branch.count({ where: { schoolId, isActive: true } });
    if (BigInt(active) >= BigInt(limit)) return issue("The school has reached its active branch limit.");
  }
}

export async function confirmPaidSchoolSubscription(actor: VerifiedPlatformActor, schoolId: string, input: unknown) {
  const parsed = z.object({ invoiceNumber: z.string().trim().min(1).max(80), reason, confirm: z.literal(true) }).strict().safeParse(input);
  if (!parsed.success) return issue("Enter the paid invoice number, a reason and confirmation.");
  const result = await schoolControl(actor, schoolId, "platform.subscriptions.manage", async (tx, id, membershipId) => {
    const school = await lockSchool(tx, id);
    if (blockedSchoolStates.includes(school.status)) return issue("Restore school access before confirming a paid subscription.");
    const sub = await getSchoolSubscription(tx, id);
    if (!sub) return issue("Assign a subscription before confirming payment.");
    const convertible = sub.status === "TRIALING" || sub.status === "EXPIRED" && !!sub.trialEndsAt;
    if (!convertible && sub.status !== "PENDING_PAYMENT") return issue("The selected subscription does not need a payment confirmation.");
    const [candidate] = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM billing_invoices WHERE school_id = ${id}::uuid AND subscription_id = ${sub.id}::uuid
        AND invoice_number = ${parsed.data.invoiceNumber}
    `;
    if (!candidate) return issue("Use an invoice issued for this school's selected subscription.");
    await tx.$queryRaw`SELECT p.id FROM billing_payments p JOIN payment_allocations a ON a.school_id = p.school_id AND a.payment_id = p.id
      WHERE a.school_id = ${id}::uuid AND a.invoice_id = ${candidate.id}::uuid ORDER BY p.id FOR UPDATE OF p`;
    await tx.$queryRaw`SELECT id FROM billing_invoices WHERE id = ${candidate.id}::uuid AND school_id = ${id}::uuid FOR UPDATE`;
    const invoice = await tx.billingInvoice.findFirst({ where: { id: candidate.id, schoolId: id, subscriptionId: sub.id },
      include: { allocations: { include: { payment: { select: {
        status: true, currency: true, capturedAt: true, reversedAt: true,
        refunds: { where: { status: { in: ["REQUESTED", "APPROVED", "PROCESSING", "COMPLETED"] } }, select: { id: true }, take: 1 },
      } } } } },
    });
    const now = new Date();
    if (!invoice || invoice.status !== "PAID" || invoice.currency !== sub.currency || !invoice.periodStart || !invoice.periodEnd || invoice.periodStart.getTime() !== sub.currentPeriodStart.getTime()
      || invoice.periodEnd.getTime() !== sub.currentPeriodEnd.getTime() || invoice.periodStart > now || invoice.periodEnd <= now) {
      return issue("A paid invoice covering the current subscription period is required.");
    }
    const total = BigInt(invoice.totalMinor);
    const captured = invoice.allocations.reduce((sum, row) => {
      const payment = row.payment;
      return payment.status === "CAPTURED" && payment.currency === invoice.currency && payment.capturedAt && !payment.reversedAt && !payment.refunds.length
        ? sum + BigInt(row.amountMinor) : sum;
    }, 0n);
    if (total <= 0n || captured !== total || BigInt(invoice.paidMinor) !== total) {
      return issue("The invoice must be fully covered by captured payments without pending or completed refunds.");
    }
    const updated = await tx.schoolSubscription.updateMany({ where: { id: sub.id, schoolId: id, status: sub.status },
      data: { status: "ACTIVE", renewalAt: sub.cancelAtPeriodEnd ? null : invoice.periodEnd, graceEndsAt: null } });
    if (!updated.count) return issue("The subscription changed. Refresh before confirming payment.");
    const eventType = convertible ? "TRIAL_CONVERTED" : "FIRST_PAYMENT_CONFIRMED";
    const metadata = { invoiceId: invoice.id, invoiceNumber: invoice.invoiceNumber, reason: parsed.data.reason };
    await tx.subscriptionEvent.create({ data: { id: randomUUID(), schoolId: id, subscriptionId: sub.id, eventType,
      fromStatus: sub.status, toStatus: "ACTIVE", metadata } });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: membershipId }, {
      action: "school.subscription." + eventType.toLowerCase(), entityType: "SchoolSubscription", entityId: sub.id,
      metadata: { schoolId: id, ...metadata },
    });
    return { updated: true };
  });
  await invalidateDashboardCacheForSchool(schoolId).catch(() => 0);
  return result;
}
