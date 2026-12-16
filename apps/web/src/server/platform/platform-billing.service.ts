import "server-only";
import { randomUUID } from "node:crypto";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { nextPlatformNumber } from "@arclivo/database/numbering";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import {
  authorizePlatformPermissionInTransaction,
  type VerifiedPlatformActor,
} from "@arclivo/permissions/server";
import {
  createSubscriptionInputSchema,
  invoiceIssueInputSchema,
  manualPaymentInputSchema,
  planVersionConfigurationSchema,
} from "@arclivo/billing";
import { z } from "zod";

export class PlatformBillingError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = "PlatformBillingError";
  }
}

async function requirePermission(
  transaction: Prisma.TransactionClient,
  actor: VerifiedPlatformActor,
  permission: string,
): Promise<void> {
  const decision = await authorizePlatformPermissionInTransaction(transaction, { actor, permission });
  if (!decision.allowed || decision.scope !== "PLATFORM") {
    throw new PlatformBillingError("This billing action is not authorized.", 403, "FORBIDDEN");
  }
}

function transaction<Result>(
  actor: VerifiedPlatformActor,
  operation: (transaction: Prisma.TransactionClient) => Promise<Result>,
  options?: { maxWait?: number; timeout?: number },
) {
  if (!actor.platformMembershipId) {
    throw new PlatformBillingError("A verified platform context is required.", 403, "FORBIDDEN");
  }
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId },
    operation,
    options,
  );
}

function parse<T>(schema: z.ZodType<T>, input: unknown, message: string): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new PlatformBillingError(message, 400, "INVALID_INPUT");
  return result.data;
}

export async function createPlatformSubscription(
  actor: VerifiedPlatformActor,
  input: unknown,
) {
  const parsed = parse(createSubscriptionInputSchema, input, "The subscription configuration is invalid.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.subscriptions.manage");
    const lockedSchools = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "schools" WHERE "id" = ${parsed.schoolId}::uuid FOR UPDATE
    `;
    if (lockedSchools.length === 0) throw new PlatformBillingError("School not found.", 404, "NOT_FOUND");
    const [school, version] = await Promise.all([
      tx.school.findUnique({ where: { id: parsed.schoolId }, select: { id: true, status: true } }),
      tx.planVersion.findUnique({
        where: { id: parsed.planVersionId },
        include: { plan: { select: { id: true, code: true, status: true } } },
      }),
    ]);
    if (!school) throw new PlatformBillingError("School not found.", 404, "NOT_FOUND");
    if (!version || version.plan.status !== "ACTIVE") {
      throw new PlatformBillingError("The selected plan version is not active.", 409, "CONFLICT");
    }
    const configuration = planVersionConfigurationSchema.parse(version.configuration);
    if (!configuration.billingCycles.includes(parsed.billingCycle)) {
      throw new PlatformBillingError("The plan does not support this billing cycle.", 400, "INVALID_INPUT");
    }
    if (configuration.pricing.model !== "FIXED") {
      throw new PlatformBillingError("This subscription setup supports fixed-price plans only.", 409, "CONFLICT");
    }
    const price = configuration.pricing.prices[parsed.billingCycle];
    if (!price) throw new PlatformBillingError("The plan version has no authoritative price.", 409, "CONFLICT");

    const active = await tx.schoolSubscription.findMany({
      where: {
        schoolId: parsed.schoolId,
        status: { in: ["TRIALING", "PENDING_PAYMENT", "ACTIVE", "PAST_DUE", "GRACE_PERIOD"] },
      },
      select: { id: true },
    });
    if (active.length > 0) throw new PlatformBillingError("The school already has an active subscription period.", 409, "CONFLICT");

    const now = new Date();
    const periodMonths = parsed.billingCycle === "MONTHLY" ? 1 : parsed.billingCycle === "QUARTERLY" ? 3 : parsed.billingCycle === "HALF_YEARLY" ? 6 : 12;
    const periodEnd = new Date(now);
    periodEnd.setUTCMonth(periodEnd.getUTCMonth() + periodMonths);
    const trialDays = parsed.startTrial ? (parsed.trialDays ?? configuration.trialDays) : 0;
    const trialEndsAt = trialDays > 0 ? new Date(now.getTime() + trialDays * 86_400_000) : null;
    const subscription = await tx.schoolSubscription.create({
      data: {
        id: randomUUID(),
        schoolId: parsed.schoolId,
        planVersionId: parsed.planVersionId,
        status: trialEndsAt ? "TRIALING" : "PENDING_PAYMENT",
        billingCycle: parsed.billingCycle,
        currency: configuration.pricing.currency,
        agreedPriceMinor: price,
        snapshot: {
          planCode: version.plan.code,
          planName: configuration.name,
          pricingModel: configuration.pricing.model,
          priceMinor: price,
          billingCycle: parsed.billingCycle,
        },
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        trialEndsAt,
        renewalAt: trialEndsAt ?? periodEnd,
      },
    });
    await tx.subscriptionEvent.create({
      data: {
        id: randomUUID(),
        subscriptionId: subscription.id,
        schoolId: parsed.schoolId,
        eventType: trialEndsAt ? "TRIAL_STARTED" : "SUBSCRIPTION_CREATED",
        fromStatus: "DRAFT",
        toStatus: subscription.status,
        metadata: { reason: parsed.reason, billingCycle: parsed.billingCycle },
      },
    });
    await writePlatformAuditEvent(tx, {
      actorId: actor.userId,
      platformMembershipId: actor.platformMembershipId!,
    }, {
      action: trialEndsAt ? "billing.subscription.trial_started" : "billing.subscription.created",
      entityType: "SchoolSubscription",
      entityId: subscription.id,
      metadata: { planCode: version.plan.code, billingCycle: parsed.billingCycle, reason: parsed.reason },
    });
    return subscription;
  });
}

export async function issuePlatformSubscriptionInvoice(
  actor: VerifiedPlatformActor,
  input: unknown,
) {
  const parsed = parse(invoiceIssueInputSchema, input, "The invoice issue request is invalid.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.invoices.issue");
    const lockedInvoices = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "billing_invoices" WHERE "id" = ${parsed.invoiceId}::uuid FOR UPDATE
    `;
    if (lockedInvoices.length === 0) throw new PlatformBillingError("Invoice not found.", 404, "NOT_FOUND");
    const invoice = await tx.billingInvoice.findUnique({ where: { id: parsed.invoiceId } });
    if (!invoice) throw new PlatformBillingError("Invoice not found.", 404, "NOT_FOUND");
    if (invoice.status !== "DRAFT") throw new PlatformBillingError("Only draft invoices can be issued.", 409, "CONFLICT");
    const issued = await tx.billingInvoice.update({
      where: { id: invoice.id },
      data: {
        status: "ISSUED",
        issueDate: new Date(),
        dueDate: parsed.dueDate ? new Date(parsed.dueDate) : null,
      },
    });
    await writePlatformAuditEvent(tx, {
      actorId: actor.userId,
      platformMembershipId: actor.platformMembershipId!,
    }, {
      action: "billing.invoice.issued",
      entityType: "BillingInvoice",
      entityId: invoice.id,
      metadata: { invoiceNumber: invoice.invoiceNumber, reason: parsed.reason },
    });
    return issued;
  });
}

export async function createPlatformSubscriptionInvoice(
  actor: VerifiedPlatformActor,
  input: unknown,
) {
  const parsed = parse(z.object({
    subscriptionId: z.uuid(),
    reason: z.string().trim().min(1).max(500),
    dueDate: z.iso.datetime({ offset: true }).optional(),
  }).strict(), input, "The invoice request is invalid.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.invoices.issue");
    const lockedSubscriptions = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "school_subscriptions" WHERE "id" = ${parsed.subscriptionId}::uuid FOR UPDATE
    `;
    if (lockedSubscriptions.length === 0) throw new PlatformBillingError("Subscription not found.", 404, "NOT_FOUND");
    const subscription = await tx.schoolSubscription.findUnique({
      where: { id: parsed.subscriptionId },
      include: { planVersion: { select: { configuration: true } } },
    });
    if (!subscription) throw new PlatformBillingError("Subscription not found.", 404, "NOT_FOUND");
    const existingPeriodInvoice = await tx.billingInvoice.findFirst({
      where: {
        subscriptionId: subscription.id,
        periodStart: subscription.currentPeriodStart,
        periodEnd: subscription.currentPeriodEnd,
      },
      select: { id: true },
    });
    if (existingPeriodInvoice) {
      throw new PlatformBillingError("An invoice already exists for this subscription period.", 409, "CONFLICT");
    }
    const configuration = planVersionConfigurationSchema.parse(subscription.planVersion.configuration);
    if (configuration.pricing.model !== "FIXED") {
      throw new PlatformBillingError("Server invoice creation supports fixed-price plans only.", 409, "CONFLICT");
    }
    const amountMinor = configuration.pricing.prices[subscription.billingCycle as "MONTHLY" | "QUARTERLY" | "HALF_YEARLY" | "YEARLY"];
    if (!amountMinor) throw new PlatformBillingError("The plan snapshot has no invoice amount.", 409, "CONFLICT");
    if (BigInt(subscription.agreedPriceMinor) !== BigInt(amountMinor)) {
      throw new PlatformBillingError("The subscription agreed price must match its immutable plan snapshot.", 409, "CONFLICT");
    }
    const invoiceNumber = await nextPlatformNumber(tx, {
      seriesKey: "BILLING_INVOICE",
      prefix: process.env.BILLING_INVOICE_PREFIX ?? "INV-",
      padding: 6,
    });
    const invoiceId = randomUUID();
    const invoice = await tx.billingInvoice.create({
      data: {
        id: invoiceId,
        schoolId: subscription.schoolId,
        subscriptionId: subscription.id,
        invoiceNumber,
        status: "DRAFT",
        currency: subscription.currency,
        snapshot: {
          planName: configuration.name,
          billingCycle: subscription.billingCycle,
          agreedPriceMinor: subscription.agreedPriceMinor,
        },
        subtotalMinor: subscription.agreedPriceMinor,
        discountMinor: "0",
        taxMinor: "0",
        totalMinor: subscription.agreedPriceMinor,
        paidMinor: "0",
        dueDate: parsed.dueDate ? new Date(parsed.dueDate) : null,
        periodStart: subscription.currentPeriodStart,
        periodEnd: subscription.currentPeriodEnd,
        items: {
          create: [{
            id: randomUUID(),
            description: `${configuration.name} - ${subscription.billingCycle}`,
            quantity: 1,
            unitMinor: subscription.agreedPriceMinor,
            lineMinor: subscription.agreedPriceMinor,
          }],
        },
      },
    });
    await writePlatformAuditEvent(tx, {
      actorId: actor.userId,
      platformMembershipId: actor.platformMembershipId!,
    }, {
      action: "billing.invoice.created",
      entityType: "BillingInvoice",
      entityId: invoice.id,
      metadata: { invoiceNumber, reason: parsed.reason },
    });
    return invoice;
  });
}

export async function recordPlatformManualPayment(
  actor: VerifiedPlatformActor,
  input: unknown,
) {
  const parsed = parse(manualPaymentInputSchema, input, "The manual payment is invalid.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.payments.record");
    const lockedInvoices = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "billing_invoices"
      WHERE "id" = ${parsed.invoiceId}::uuid AND "school_id" = ${parsed.schoolId}::uuid
      FOR UPDATE
    `;
    const [school, invoice] = await Promise.all([
      tx.school.findUnique({ where: { id: parsed.schoolId }, select: { id: true } }),
      lockedInvoices.length > 0 ? tx.billingInvoice.findUnique({ where: { id: parsed.invoiceId } }) : Promise.resolve(null),
    ]);
    if (!school || !invoice || invoice.schoolId !== parsed.schoolId) {
      throw new PlatformBillingError("The invoice does not belong to this school.", 404, "NOT_FOUND");
    }
    if (!["ISSUED", "PARTIALLY_PAID", "OVERDUE"].includes(invoice.status)) {
      throw new PlatformBillingError("Only issued invoices with an outstanding balance can receive payments.", 409, "CONFLICT");
    }
    if (invoice.currency !== parsed.currency) throw new PlatformBillingError("Payment currency mismatch.", 409, "CONFLICT");
    const amount = BigInt(parsed.amountMinor);
    const outstanding = BigInt(invoice.totalMinor) - BigInt(invoice.paidMinor);
    if (amount <= 0n || amount > outstanding) throw new PlatformBillingError("Payment amount exceeds the outstanding invoice balance.", 409, "CONFLICT");

    const paymentId = randomUUID();
    const payment = await tx.billingPayment.create({
      data: {
        id: paymentId,
        schoolId: parsed.schoolId,
        status: "CREATED",
        method: parsed.paymentMethod,
        currency: parsed.currency,
        amountMinor: parsed.amountMinor,
        provider: "MANUAL",
        metadata: { invoiceId: invoice.id },
        manual: {
          create: {
            id: randomUUID(),
            status: "PENDING_VERIFICATION",
            paymentMethod: parsed.paymentMethod,
            transactionRef: parsed.transactionRef,
            paymentDate: new Date(parsed.paymentDate),
            proofAssetId: parsed.proofAssetId,
            internalNotes: parsed.internalNotes,
            submittedBy: actor.userId,
          },
        },
      },
    });
    await writePlatformAuditEvent(tx, {
      actorId: actor.userId,
      platformMembershipId: actor.platformMembershipId!,
    }, {
      action: "billing.manual_payment.recorded",
      entityType: "BillingPayment",
      entityId: payment.id,
      metadata: { invoiceId: invoice.id, method: parsed.paymentMethod },
    });
    return payment;
  });
}

export async function approvePlatformManualPayment(
  actor: VerifiedPlatformActor,
  paymentId: string,
  input: unknown,
) {
  if (!z.uuid().safeParse(paymentId).success) {
    throw new PlatformBillingError("The payment identifier is invalid.", 400, "INVALID_INPUT");
  }
  const parsed = parse(z.object({
    invoiceId: z.uuid(),
    reason: z.string().trim().min(1).max(500),
  }).strict(), input, "The verification decision is invalid.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.payments.approve");
    const lockedPayments = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "billing_payments" WHERE "id" = ${paymentId}::uuid FOR UPDATE
    `;
    if (lockedPayments.length === 0) throw new PlatformBillingError("Manual payment not found.", 404, "NOT_FOUND");
    const payment = await tx.billingPayment.findUnique({
      where: { id: paymentId },
      include: { manual: true, allocations: true },
    });
    if (!payment || payment.provider !== "MANUAL" || !payment.manual) {
      throw new PlatformBillingError("Manual payment not found.", 404, "NOT_FOUND");
    }
    if (payment.manual.status !== "PENDING_VERIFICATION") {
      throw new PlatformBillingError("Manual payment is not pending verification.", 409, "CONFLICT");
    }
    if (payment.manual.submittedBy === actor.userId) {
      throw new PlatformBillingError("The recorder cannot approve the same payment.", 409, "CONFLICT");
    }
    const metadata = z.object({ invoiceId: z.uuid() }).passthrough().safeParse(payment.metadata);
    if (!metadata.success || metadata.data.invoiceId !== parsed.invoiceId) {
      throw new PlatformBillingError("The selected invoice does not match the invoice recorded for this payment.", 409, "CONFLICT");
    }
    const lockedInvoices = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "billing_invoices"
      WHERE "id" = ${parsed.invoiceId}::uuid AND "school_id" = ${payment.schoolId}::uuid
      FOR UPDATE
    `;
    const invoice = lockedInvoices.length > 0
      ? await tx.billingInvoice.findUnique({ where: { id: parsed.invoiceId } })
      : null;
    if (!invoice || invoice.schoolId !== payment.schoolId) {
      throw new PlatformBillingError("Invoice not found for this payment.", 404, "NOT_FOUND");
    }
    if (!["ISSUED", "PARTIALLY_PAID", "OVERDUE"].includes(invoice.status)) {
      throw new PlatformBillingError("Only issued invoices with an outstanding balance can receive payments.", 409, "CONFLICT");
    }
    if (invoice.currency !== payment.currency) throw new PlatformBillingError("Payment currency mismatch.", 409, "CONFLICT");
    const outstanding = BigInt(invoice.totalMinor) - BigInt(invoice.paidMinor);
    const amount = BigInt(payment.amountMinor);
    if (amount <= 0n || amount > outstanding) throw new PlatformBillingError("Payment amount exceeds the outstanding balance.", 409, "CONFLICT");

    await tx.billingPayment.update({
      where: { id: payment.id },
      data: {
        status: "CAPTURED",
        capturedAt: new Date(),
      },
    });
    await tx.manualPayment.update({
      where: { id: payment.manual.id },
      data: {
        status: "VERIFIED",
        verifiedBy: actor.userId,
        verifiedAt: new Date(),
      },
    });
    await tx.paymentAllocation.create({
      data: {
        id: randomUUID(),
        schoolId: payment.schoolId,
        paymentId: payment.id,
        invoiceId: invoice.id,
        amountMinor: payment.amountMinor,
      },
    });
    const paidMinor = BigInt(invoice.paidMinor) + amount;
    const invoiceStatus = paidMinor >= BigInt(invoice.totalMinor)
      ? "PAID"
      : "PARTIALLY_PAID";
    await tx.billingInvoice.update({
      where: { id: invoice.id },
      data: {
        paidMinor: paidMinor.toString(),
        status: invoiceStatus,
      },
    });
    await writePlatformAuditEvent(tx, {
      actorId: actor.userId,
      platformMembershipId: actor.platformMembershipId!,
    }, {
      action: "billing.manual_payment.approved",
      entityType: "BillingPayment",
      entityId: payment.id,
      metadata: { invoiceId: invoice.id, reason: parsed.reason },
    });
    return { paymentId: payment.id, status: "VERIFIED", invoiceStatus };
  });
}

export async function requestPlatformRefund(
  actor: VerifiedPlatformActor,
  input: unknown,
) {
  const parsed = parse(z.object({
    paymentId: z.uuid(),
    invoiceId: z.uuid().optional(),
    amountMinor: z.string().max(19).refine((value) => /^(0|[1-9]\d*)$/.test(value)),
    reason: z.string().trim().min(1).max(500),
  }).strict(), input, "The refund request is invalid.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.refunds.request");
    const lockedPayments = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "billing_payments" WHERE "id" = ${parsed.paymentId}::uuid FOR UPDATE
    `;
    if (lockedPayments.length === 0) throw new PlatformBillingError("Refundable captured payment not found.", 404, "NOT_FOUND");
    const payment = await tx.billingPayment.findUnique({
      where: { id: parsed.paymentId },
      include: { refunds: true, allocations: true },
    });
    if (!payment || payment.status !== "CAPTURED") {
      throw new PlatformBillingError("Refundable captured payment not found.", 404, "NOT_FOUND");
    }
    const amount = BigInt(parsed.amountMinor);
    const completed = payment.refunds
      .filter((refund) => refund.status === "COMPLETED")
      .reduce((sum, refund) => sum + BigInt(refund.amountMinor), 0n);
    const reserved = payment.refunds
      .filter((refund) => ["REQUESTED", "APPROVED", "PROCESSING"].includes(refund.status))
      .reduce((sum, refund) => sum + BigInt(refund.amountMinor), 0n);
    const refundable = BigInt(payment.amountMinor) - completed - reserved;
    if (amount <= 0n || amount > refundable) {
      throw new PlatformBillingError("Refund amount exceeds the refundable balance.", 409, "CONFLICT");
    }
    if (parsed.invoiceId) {
      const allocation = payment.allocations.find((item) => item.invoiceId === parsed.invoiceId);
      if (!allocation) throw new PlatformBillingError("The payment was not allocated to this invoice.", 409, "CONFLICT");
    }
    const refund = await tx.billingRefund.create({
      data: {
        id: randomUUID(),
        schoolId: payment.schoolId,
        paymentId: payment.id,
        invoiceId: parsed.invoiceId,
        status: "REQUESTED",
        amountMinor: parsed.amountMinor,
        currency: payment.currency,
        reason: parsed.reason,
        requestedBy: actor.userId,
      },
    });
    await writePlatformAuditEvent(tx, {
      actorId: actor.userId,
      platformMembershipId: actor.platformMembershipId!,
    }, {
      action: "billing.refund.requested",
      entityType: "BillingRefund",
      entityId: refund.id,
      metadata: { reason: parsed.reason },
    });
    return refund;
  });
}

export async function approvePlatformRefund(
  actor: VerifiedPlatformActor,
  refundId: string,
  input: unknown,
) {
  if (!z.uuid().safeParse(refundId).success) {
    throw new PlatformBillingError("The refund identifier is invalid.", 400, "INVALID_INPUT");
  }
  const parsed = parse(z.object({
    reason: z.string().trim().min(1).max(500),
  }).strict(), input, "The refund decision is invalid.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.refunds.approve");
    const lockedRefunds = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "billing_refunds" WHERE "id" = ${refundId}::uuid FOR UPDATE
    `;
    if (lockedRefunds.length === 0) throw new PlatformBillingError("Refund not found.", 404, "NOT_FOUND");
    const refund = await tx.billingRefund.findUnique({ where: { id: refundId } });
    if (!refund) throw new PlatformBillingError("Refund not found.", 404, "NOT_FOUND");
    if (refund.status !== "REQUESTED") throw new PlatformBillingError("Only requested refunds can be approved.", 409, "CONFLICT");
    if (refund.requestedBy === actor.userId) throw new PlatformBillingError("The requester cannot approve the same refund.", 409, "CONFLICT");
    const approved = await tx.billingRefund.update({
      where: { id: refund.id },
      data: {
        status: "APPROVED",
        approvedBy: actor.userId,
        approvedAt: new Date(),
      },
    });
    await writePlatformAuditEvent(tx, {
      actorId: actor.userId,
      platformMembershipId: actor.platformMembershipId!,
    }, {
      action: "billing.refund.approved",
      entityType: "BillingRefund",
      entityId: refund.id,
      metadata: { reason: parsed.reason },
    });
    return approved;
  });
}

export async function getPlatformSubscriptionDirectory(
  actor: VerifiedPlatformActor,
  input: unknown = {},
) {
  const parsed = parse(z.object({
    page: z.coerce.number().int().min(0).max(10_000).default(0),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  }).strict(), input, "The subscription filters are invalid.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.subscriptions.view");
    const [total, items] = await Promise.all([
      tx.schoolSubscription.count(),
      tx.schoolSubscription.findMany({
        include: {
          school: { select: { id: true, name: true, schoolCode: true } },
          planVersion: { select: { version: true, plan: { select: { code: true } } } },
        },
        orderBy: { updatedAt: "desc" },
        skip: parsed.page * parsed.pageSize,
        take: parsed.pageSize,
      }),
    ]);
    return { items, total, page: parsed.page, pageSize: parsed.pageSize };
  }, { maxWait: 15_000, timeout: 30_000 });
}

export async function getPlatformInvoiceDirectory(
  actor: VerifiedPlatformActor,
  input: unknown = {},
) {
  const parsed = parse(z.object({
    page: z.coerce.number().int().min(0).max(10_000).default(0),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  }).strict(), input, "The invoice filters are invalid.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.invoices.view");
    const [total, items] = await Promise.all([
      tx.billingInvoice.count(),
      tx.billingInvoice.findMany({
        include: { school: { select: { id: true, name: true, schoolCode: true } } },
        orderBy: { createdAt: "desc" },
        skip: parsed.page * parsed.pageSize,
        take: parsed.pageSize,
      }),
    ]);
    return { items, total, page: parsed.page, pageSize: parsed.pageSize };
  }, { maxWait: 15_000, timeout: 30_000 });
}

export async function getPlatformPaymentDirectory(
  actor: VerifiedPlatformActor,
  input: unknown = {},
) {
  const parsed = parse(z.object({
    page: z.coerce.number().int().min(0).max(10_000).default(0),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  }).strict(), input, "The payment filters are invalid.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.payments.view");
    const [total, items] = await Promise.all([
      tx.billingPayment.count(),
      tx.billingPayment.findMany({
        include: { school: { select: { id: true, name: true, schoolCode: true } }, manual: true },
        orderBy: { createdAt: "desc" },
        skip: parsed.page * parsed.pageSize,
        take: parsed.pageSize,
      }),
    ]);
    return { items, total, page: parsed.page, pageSize: parsed.pageSize };
  }, { maxWait: 15_000, timeout: 30_000 });
}

export async function getPlatformRefundDirectory(
  actor: VerifiedPlatformActor,
  input: unknown = {},
) {
  const parsed = parse(z.object({
    page: z.coerce.number().int().min(0).max(10_000).default(0),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  }).strict(), input, "The refund filters are invalid.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.refunds.request");
    const [total, items] = await Promise.all([
      tx.billingRefund.count(),
      tx.billingRefund.findMany({
        include: {
          payment: {
            select: {
              method: true,
              provider: true,
              amountMinor: true,
              school: { select: { id: true, name: true, schoolCode: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: parsed.page * parsed.pageSize,
        take: parsed.pageSize,
      }),
    ]);
    return { items, total, page: parsed.page, pageSize: parsed.pageSize };
  }, { maxWait: 15_000, timeout: 30_000 });
}

export async function getPlatformBillingAnalytics(actor: VerifiedPlatformActor) {
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.invoices.view");
    const [subscriptions, invoices, payments, refunds] = await Promise.all([
      tx.$queryRaw<Array<{ status: string; count: string }>>`
        SELECT "status"::text AS "status", COUNT(*)::text AS "count"
        FROM "school_subscriptions"
        GROUP BY "status"::text
        ORDER BY "status"::text
      `,
      tx.$queryRaw<Array<{ status: string; currency: string; count: string; totalMinor: string; paidMinor: string }>>`
        SELECT "status"::text AS "status", "currency"::text AS "currency",
          COUNT(*)::text AS "count",
          COALESCE(SUM("total_minor"::numeric), 0)::text AS "totalMinor",
          COALESCE(SUM("paid_minor"::numeric), 0)::text AS "paidMinor"
        FROM "billing_invoices"
        GROUP BY "status"::text, "currency"::text
        ORDER BY "status"::text, "currency"::text
      `,
      tx.$queryRaw<Array<{ status: string; currency: string; count: string; amountMinor: string }>>`
        SELECT "status"::text AS "status", "currency"::text AS "currency",
          COUNT(*)::text AS "count",
          COALESCE(SUM("amount_minor"::numeric), 0)::text AS "amountMinor"
        FROM "billing_payments"
        GROUP BY "status"::text, "currency"::text
        ORDER BY "status"::text, "currency"::text
      `,
      tx.$queryRaw<Array<{ status: string; currency: string; count: string; amountMinor: string }>>`
        SELECT "status"::text AS "status", "currency"::text AS "currency",
          COUNT(*)::text AS "count",
          COALESCE(SUM("amount_minor"::numeric), 0)::text AS "amountMinor"
        FROM "billing_refunds"
        GROUP BY "status"::text, "currency"::text
        ORDER BY "status"::text, "currency"::text
      `,
    ]);
    return {
      definitions: {
        mrr: "Unavailable: no persisted recurring revenue model or immutable normalized subscriptions.",
        arr: "Unavailable: no persisted recurring revenue model or immutable normalized subscriptions.",
        collectedPayments: "CAPTURED manual and provider payments only.",
        outstandingInvoices: "ISSUED and partially paid invoice totals, not collected revenue.",
      },
      subscriptions: subscriptions.map((row) => ({ status: row.status, count: Number(row.count) })),
      invoices: invoices.map((row) => ({ ...row, count: Number(row.count) })),
      payments: payments.map((row) => ({ ...row, count: Number(row.count) })),
      refunds: refunds.map((row) => ({ ...row, count: Number(row.count) })),
    };
  }, { maxWait: 15_000, timeout: 30_000 });
}
