import { billingStatuses } from "@/features/platform/billing-filters";
import "server-only";
import { storageSalesEnabled } from "../school/storage-rollout";
import { invoiceTaxSettings } from "@/server/billing/invoice-tax";
import { billingDocumentParties, renderIssuedInvoice } from "@/server/billing/invoice-document";
import { randomUUID } from "node:crypto";
import { getPrismaClient, Prisma } from "@arclivo/database/client";
import { nextPlatformNumber } from "@arclivo/database/numbering";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import {
  authorizePlatformPermissionInTransaction,
  type VerifiedPlatformActor,
} from "@arclivo/permissions/server";
import {
  cancelRazorpayPaymentLink,
  createRazorpayPaymentLink,
  parseRazorpayPaymentLinkSnapshot,
} from "@arclivo/billing/providers/razorpay";
import {
  billingCycles,
  type BillingCycle,
  createSubscriptionInputSchema,
  calculatePlanPrice,
  calculateProration,
  calculateInvoiceDraftTotals,
  calculateArrByCurrency,
  calculateMrrByCurrency,
  defaultCommissionPolicy,
  type DiscountConfiguration,
  getBillingPeriod,
  generateBillingPdf,
  invoiceIssueInputSchema,
  manualPaymentInputSchema,
  planVersionConfigurationSchema,
} from "@arclivo/billing";
import { z } from "zod";
import {
  recordSalesPartnerCollection,
  recordSalesPartnerRefundAdjustment,
} from "@/server/billing/sales-partner-commission.service";

export class PlatformBillingError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = "PlatformBillingError";
  }
}

const commissionPolicyInputSchema = z.object({
  firstCollectionRateBasisPoints: z.coerce.number().int().min(0).max(10_000),
  renewalCollectionRateBasisPoints: z.coerce.number().int().min(0).max(10_000),
  holdingDays: z.coerce.number().int().min(0).max(90),
  minimumWithdrawalMinor: z.string().regex(/^(0|[1-9][0-9]{0,18})$/)
    .refine((value) => BigInt(value) <= 9_223_372_036_854_775_807n),
  maximumWithdrawalMinor: z.string().regex(/^(0|[1-9][0-9]{0,18})$|^$/).optional()
    .refine((value) => !value || BigInt(value) <= 9_223_372_036_854_775_807n),
  payoutDayOfMonth: z.coerce.number().int().min(1).max(28),
  active: z.enum(["true", "false"]).transform((value) => value === "true"),
  effectiveAt: z.iso.date(),
  reason: z.string().trim().min(5).max(500),
}).strict().superRefine((value, ctx) => {
  if (value.maximumWithdrawalMinor && BigInt(value.maximumWithdrawalMinor) < BigInt(value.minimumWithdrawalMinor)) {
    ctx.addIssue({ code: "custom", path: ["maximumWithdrawalMinor"], message: "Maximum withdrawal cannot be less than the minimum." });
  }
});

export async function getPlatformCommissionPolicy(actor: VerifiedPlatformActor) {
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.manage");
    const [policy] = await tx.$queryRaw<Array<{
      first_collection_rate_bps: number; renewal_collection_rate_bps: number; holding_days: number;
      active: boolean; version: number; minimum_withdrawal_minor: string; maximum_withdrawal_minor: string | null;
      payout_day_of_month: number; effective_at: Date;
    }>>`SELECT first_collection_rate_bps, renewal_collection_rate_bps, holding_days, active, version,
      minimum_withdrawal_minor, maximum_withdrawal_minor, payout_day_of_month, effective_at
      FROM sales_partner_commission_policy WHERE key = 'GLOBAL'`;
    return policy ? {
      firstCollectionRateBasisPoints: policy.first_collection_rate_bps,
      renewalCollectionRateBasisPoints: policy.renewal_collection_rate_bps,
      holdingDays: policy.holding_days,
      active: policy.active,
      version: policy.version,
      minimumWithdrawalMinor: policy.minimum_withdrawal_minor,
      maximumWithdrawalMinor: policy.maximum_withdrawal_minor,
      payoutDayOfMonth: policy.payout_day_of_month,
      effectiveAt: policy.effective_at.toISOString().slice(0, 10),
    } : {
      ...defaultCommissionPolicy, active: false, version: 0, minimumWithdrawalMinor: "50000",
      maximumWithdrawalMinor: null, payoutDayOfMonth: 7, effectiveAt: new Date().toISOString().slice(0, 10),
    };
  });
}

export async function updatePlatformCommissionPolicy(actor: VerifiedPlatformActor, input: unknown) {
  const data = parse(commissionPolicyInputSchema, input, "Commission policy values are invalid.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.manage");
    const [current] = await tx.$queryRaw<Array<{ version: number; effective_at: Date }>>`SELECT version, effective_at FROM sales_partner_commission_policy WHERE key = 'GLOBAL' FOR UPDATE`;
    if (!current) throw new PlatformBillingError("Commission policy configuration is unavailable.", 503, "PERSISTENCE_UNAVAILABLE");
    if (data.effectiveAt < current.effective_at.toISOString().slice(0, 10)) {
      throw new PlatformBillingError("A new policy version cannot be dated before the latest scheduled effective date.", 409, "POLICY_EFFECTIVE_DATE_CONFLICT");
    }
    const version = current.version + 1;
    const maximumWithdrawalMinor = data.maximumWithdrawalMinor?.trim() || null;
    await tx.$executeRaw`INSERT INTO sales_partner_commission_policy_versions
      (version, first_collection_rate_bps, renewal_collection_rate_bps, holding_days,
       minimum_withdrawal_minor, maximum_withdrawal_minor, payout_day_of_month,
       active, effective_at, change_reason, changed_by)
      VALUES (${version}, ${data.firstCollectionRateBasisPoints}, ${data.renewalCollectionRateBasisPoints},
       ${data.holdingDays}, ${data.minimumWithdrawalMinor}, ${maximumWithdrawalMinor}, ${data.payoutDayOfMonth},
       ${data.active}, ${data.effectiveAt}::date, ${data.reason}, ${actor.platformMembershipId!})`;
    const updated = await tx.$executeRaw`UPDATE sales_partner_commission_policy
      SET first_collection_rate_bps = ${data.firstCollectionRateBasisPoints},
          renewal_collection_rate_bps = ${data.renewalCollectionRateBasisPoints},
          holding_days = ${data.holdingDays}, minimum_withdrawal_minor = ${data.minimumWithdrawalMinor},
          maximum_withdrawal_minor = ${maximumWithdrawalMinor}, payout_day_of_month = ${data.payoutDayOfMonth},
          effective_at = ${data.effectiveAt}::date, active = ${data.active}, version = ${version},
          updated_by = ${actor.platformMembershipId!}, updated_at = CURRENT_TIMESTAMP
      WHERE key = 'GLOBAL'`;
    if (!updated) throw new PlatformBillingError("The commission policy could not be saved.", 409, "CONFLICT");
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "billing.commission_policy.updated", entityType: "SalesPartnerCommissionPolicy", entityId: "GLOBAL",
      metadata: { firstCollectionRateBasisPoints: data.firstCollectionRateBasisPoints,
        renewalCollectionRateBasisPoints: data.renewalCollectionRateBasisPoints,
        holdingDays: data.holdingDays, minimumWithdrawalMinor: data.minimumWithdrawalMinor,
        maximumWithdrawalMinor, payoutDayOfMonth: data.payoutDayOfMonth, active: data.active,
        effectiveAt: data.effectiveAt, version, reason: data.reason },
    });
    return { firstCollectionRateBasisPoints: data.firstCollectionRateBasisPoints,
      renewalCollectionRateBasisPoints: data.renewalCollectionRateBasisPoints, holdingDays: data.holdingDays,
      minimumWithdrawalMinor: data.minimumWithdrawalMinor, maximumWithdrawalMinor,
      payoutDayOfMonth: data.payoutDayOfMonth, active: data.active, effectiveAt: data.effectiveAt, version };
  });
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

const negotiatedQuote = z.object({ pricingAgreement: z.object({
  model: z.literal("NEGOTIATED_FIXED"), priceMinor: z.string().regex(/^[1-9][0-9]{0,18}$/),
  planVersionId: z.uuid(), recordedBy: z.uuid(),
}).strict() }).passthrough();

export async function quotePlatformPlan(
  tx: Prisma.TransactionClient, schoolId: string, configuration: z.infer<typeof planVersionConfigurationSchema>,
  cycle: BillingCycle, now: Date,
) {
  const pricing = configuration.pricing;
  const usage = pricing.model === "FIXED" ? undefined : {
    activeStudentCount: await tx.student.count({ where: { schoolId, status: "ACTIVE", archivedAt: null } }),
    measuredAt: now,
  };
  const base = pricing.model === "FIXED" ? pricing.prices[cycle] :
    pricing.model === "HYBRID" ? pricing.basePricePerCycle[cycle] : undefined;
  if ((pricing.model === "FIXED" || pricing.model === "HYBRID") && base === undefined) {
    throw new PlatformBillingError("The plan version has no authoritative price for this cycle.", 409, "CONFLICT");
  }
  let price: string;
  try {
    price = calculatePlanPrice(
      pricing.model === "FIXED" ? { ...pricing, pricePerCycleMinor: BigInt(base!) } :
        pricing.model === "HYBRID" ? { ...pricing, basePricePerCycleMinor: BigInt(base!),
          additionalStudentPerMonthMinor: BigInt(pricing.additionalStudentPerMonthMinor) } :
          pricing.model === "TIERED" ? { ...pricing, tiers: pricing.tiers.map((tier) => ({ ...tier, monthlyMinor: BigInt(tier.monthlyMinor) })) } :
          { ...pricing, pricePerStudentPerMonthMinor: BigInt(pricing.pricePerStudentPerMonthMinor),
            minimumMonthlyChargeMinor: BigInt(pricing.minimumMonthlyChargeMinor ?? "0") },
      cycle, usage,
    ).amountMinor.toString();
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    throw new PlatformBillingError("The calculated charge exceeds the supported amount.", 409, "CONFLICT");
  }

  return { price, usage };
}

async function assertPlatformPlanUsage(tx: Prisma.TransactionClient, schoolId: string, config: z.infer<typeof planVersionConfigurationSchema>) {
  const { limits } = config;
  const usage = await Promise.all([
    tx.branch.count({ where: { schoolId, isActive: true } }),
    tx.student.count({ where: { schoolId, status: "ACTIVE", archivedAt: null } }),
    tx.employee.count({ where: { schoolId, archivedAt: null } }),
    tx.employee.count({ where: { schoolId, archivedAt: null, isTeacher: true } }),
  ]);
  const configured = [limits.branches, limits.activeStudents, limits.staff, limits.teachers];
  if (configured.some((maximum, index) => typeof maximum === "string" && BigInt(usage[index] ?? 0) > BigInt(maximum))) {
    throw new PlatformBillingError("Current branches, students or employees exceed a replacement plan limit.", 409, "CONFLICT");
  }
}

export async function createPlatformSubscription(
  actor: VerifiedPlatformActor,
  input: unknown,
) {
  return transaction(actor, (tx) => createSubscriptionInTransaction(tx, actor, input));
}

export async function createSubscriptionInTransaction(tx: Prisma.TransactionClient, actor: VerifiedPlatformActor, input: unknown) {
  const parsed = parse(createSubscriptionInputSchema, input, "The subscription configuration is invalid.");
    await requirePermission(tx, actor, "platform.subscriptions.manage");
    await tx.$queryRaw`SELECT set_config('app.current_school_id', ${parsed.schoolId}, true)`;
    const lockedSchools = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "schools" WHERE "id" = ${parsed.schoolId}::uuid FOR UPDATE
    `;
    if (lockedSchools.length === 0) throw new PlatformBillingError("School not found.", 404, "NOT_FOUND");
    const [demo] = await tx.$queryRaw<Array<{ demo: boolean }>>`
      SELECT demo_expires_at IS NOT NULL AS demo FROM company_school_management WHERE school_id = ${parsed.schoolId}::uuid`;
    if (demo?.demo && !parsed.startTrial) throw new PlatformBillingError("Demo schools support trials only.", 409, "CONFLICT");
    const [school, version] = await Promise.all([
      tx.school.findUnique({ where: { id: parsed.schoolId }, select: { id: true, status: true } }),
      tx.planVersion.findUnique({
        where: { id: parsed.planVersionId },
        include: { plan: { select: { id: true, code: true, status: true } } },
      }),
    ]);
    if (!school) throw new PlatformBillingError("School not found.", 404, "NOT_FOUND");
    if (["ARCHIVED", "INACTIVE", "SUSPENDED"].includes(school.status)) {
      throw new PlatformBillingError("Restore the school before assigning a subscription.", 409, "CONFLICT");
    }
    if (!version || version.plan.status !== "ACTIVE") {
      throw new PlatformBillingError("The selected plan version is not active.", 409, "CONFLICT");
    }
    const configuration = planVersionConfigurationSchema.parse(version.configuration);
    if (!configuration.billingCycles.includes(parsed.billingCycle)) {
      throw new PlatformBillingError("The plan does not support this billing cycle.", 400, "INVALID_INPUT");
    }
    const maxBranches = configuration.limits.branches;
    if (typeof maxBranches === "string" && BigInt(await tx.branch.count({ where: { schoolId: parsed.schoolId, isActive: true } })) > BigInt(maxBranches)) {
      throw new PlatformBillingError("The school already exceeds the plan's branch allowance.", 409, "CONFLICT");
    }
    const now = new Date();
    const cycle = parsed.billingCycle;
    const quote = await quotePlatformPlan(tx, parsed.schoolId, configuration, cycle, now);
    if (parsed.negotiatedPriceMinor) {
      await requirePermission(tx, actor, "platform.billing.plans.publish");
      if (demo?.demo) throw new PlatformBillingError("Demo trials cannot use negotiated pricing.", 409, "CONFLICT");
    }
    const price = parsed.negotiatedPriceMinor ?? quote.price;
    const usage = quote.usage;
    const expiredTrials = await tx.schoolSubscription.updateManyAndReturn({
      where: { schoolId: parsed.schoolId, status: "TRIALING", trialEndsAt: { lte: now } },
      data: { status: "EXPIRED" }, select: { id: true, trialEndsAt: true },
    });
    if (expiredTrials.length) await tx.subscriptionEvent.createMany({
      data: expiredTrials.map((expired) => ({
        schoolId: parsed.schoolId, subscriptionId: expired.id, eventType: "TRIAL_EXPIRED",
        fromStatus: "TRIALING", toStatus: "EXPIRED", metadata: { endedAt: expired.trialEndsAt?.toISOString() ?? "" },
      })),
    });
    const active = await tx.schoolSubscription.findMany({
      where: {
        schoolId: parsed.schoolId,
        status: { in: ["TRIALING", "PENDING_PAYMENT", "ACTIVE", "PAST_DUE", "GRACE_PERIOD"] },
      },
      select: { id: true },
    });
    if (active.length > 0) throw new PlatformBillingError("The school already has an active subscription period.", 409, "CONFLICT");

    const { endExclusive: periodEnd } = getBillingPeriod(now, cycle);
    const trialDays = parsed.startTrial ? (parsed.trialDays ?? configuration.trialDays) : 0;
    if (parsed.startTrial && trialDays === 0) {
      throw new PlatformBillingError("Enter a trial duration or choose a plan with a configured trial.", 400, "INVALID_INPUT");
    }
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
          pricingModel: parsed.negotiatedPriceMinor ? "NEGOTIATED_FIXED" : configuration.pricing.model,
          ...(parsed.negotiatedPriceMinor ? { pricingAgreement: { model: "NEGOTIATED_FIXED", priceMinor: price, planVersionId: parsed.planVersionId, recordedBy: actor.userId } } : {}),
          priceMinor: price,
          ...(usage ? { activeStudentCount: usage.activeStudentCount, usageMeasuredAt: usage.measuredAt.toISOString() } : {}),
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
      metadata: { planCode: version.plan.code, billingCycle: parsed.billingCycle, reason: parsed.reason, negotiated: !!parsed.negotiatedPriceMinor },
    });
    return subscription;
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
        dueDate: parsed.dueDate ? new Date(parsed.dueDate) : invoice.dueDate,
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

export function saveSchoolInvoiceTax(actor: VerifiedPlatformActor, input: unknown) {
  const { schoolId, reason, ...settings } = parse(invoiceTaxSettings.extend({
    schoolId: z.uuid(), reason: z.string().trim().min(5).max(500),
  }).strict(), input, "Select a school and enter a valid tax code, rate and reason.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.plans.publish");
    await tx.$queryRaw`SELECT set_config('app.current_school_id', ${schoolId}, true)`;
    const school = await tx.school.findUnique({ where: { id: schoolId }, select: { status: true } });
    if (!school || school.status === "ARCHIVED") throw new PlatformBillingError("Select an available school.", 409, "CONFLICT");
    await tx.$executeRaw`INSERT INTO company_school_invoice_tax (school_id, settings) VALUES (${schoolId}::uuid, ${JSON.stringify(settings)}::jsonb)
      ON CONFLICT (school_id) DO UPDATE SET settings = EXCLUDED.settings, updated_at = CURRENT_TIMESTAMP`;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "billing.tax.settings_updated", entityType: "School", entityId: schoolId, metadata: { ...settings, reason },
    });
    return { updated: true };
  });
}

export function getSchoolInvoiceTax(actor: VerifiedPlatformActor, schoolId: string) {
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.plans.publish");
    const [row] = await tx.$queryRaw<Array<{ settings: unknown }>>`
      SELECT settings FROM company_school_invoice_tax WHERE school_id = ${schoolId}::uuid`;
    return row ? invoiceTaxSettings.parse(row.settings) : null;
  });
}

export async function createPlatformSubscriptionInvoice(
  actor: VerifiedPlatformActor,
  input: unknown,
) {
  const parsed = parse(z.object({
    subscriptionId: z.uuid(),
    renewal: z.boolean().default(false),
    renewalPlanCode: z.string().trim().toUpperCase().regex(/^[A-Z][A-Z0-9_]{1,39}$/).or(z.literal("")).optional(),
    couponCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,64}$/).or(z.literal("")).optional(),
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
      include: { planVersion: { select: { configuration: true, plan: { select: { code: true } } } } },
    });
    if (!subscription) throw new PlatformBillingError("Subscription not found.", 404, "NOT_FOUND");
    const [demo] = await tx.$queryRaw<Array<{ demo: boolean }>>`
      SELECT demo_expires_at IS NOT NULL AS demo FROM company_school_management WHERE school_id = ${subscription.schoolId}::uuid`;
    if (demo?.demo) throw new PlatformBillingError("Demo schools cannot receive invoices.", 409, "CONFLICT");
    const cycle = z.enum(billingCycles).parse(subscription.billingCycle);
    if (parsed.renewal && (subscription.cancelAtPeriodEnd ||
      !["ACTIVE", "PAST_DUE", "GRACE_PERIOD", "EXPIRED"].includes(subscription.status) ||
      !await tx.billingInvoice.count({ where: { subscriptionId: subscription.id, status: "PAID",
        periodStart: subscription.currentPeriodStart, periodEnd: subscription.currentPeriodEnd } }))) {
      throw new PlatformBillingError("Renewal requires a paid current period and a renewable subscription.", 409, "CONFLICT");
    }
    const window = parsed.renewal ? getBillingPeriod(subscription.currentPeriodEnd, cycle) :
      { start: subscription.currentPeriodStart, endExclusive: subscription.currentPeriodEnd };
    const existingPeriodInvoice = await tx.billingInvoice.findFirst({
      where: {
        subscriptionId: subscription.id,
        periodStart: window.start,
        periodEnd: window.endExclusive,
        status: { not: "VOID" },
      },
      select: { id: true },
    });
    if (existingPeriodInvoice) {
      throw new PlatformBillingError("An invoice already exists for this subscription period.", 409, "CONFLICT");
    }
    const configuration = planVersionConfigurationSchema.parse(subscription.planVersion.configuration);
    let includedStorage = configuration.limits.storageBytes;
    const agreed = BigInt(subscription.agreedPriceMinor);
    const recordedAgreement = negotiatedQuote.safeParse(subscription.snapshot);
    const agreement = recordedAgreement.data?.pricingAgreement;
    if (agreement && (agreement.planVersionId !== subscription.planVersionId || agreement.priceMinor !== subscription.agreedPriceMinor)) {
      throw new PlatformBillingError("The school's negotiated price differs from the stored agreement.", 409, "CONFLICT");
    }
    if (!agreement && configuration.pricing.model === "FIXED") {
      const cycle = subscription.billingCycle as keyof typeof configuration.pricing.prices;
      const amount = configuration.pricing.prices[cycle];
      if (amount === undefined || agreed !== BigInt(amount)) {
        throw new PlatformBillingError("The subscription charge differs from its immutable plan snapshot.", 409, "CONFLICT");
      }
    }
    let nextPlan: { planVersionId: string; planCode: string; basePriceMinor: string; activeStudentCount?: number; usageMeasuredAt?: string } | undefined;
    if (parsed.renewalPlanCode) {
      if (!parsed.renewal) throw new PlatformBillingError("Choose a replacement plan only for the next billing period.", 400, "INVALID_INPUT");
      await requirePermission(tx, actor, "platform.subscriptions.manage");
      await tx.$queryRaw`SELECT set_config('app.current_school_id', ${subscription.schoolId}, true)`;
      const plan = await tx.subscriptionPlan.findUnique({ where: { code: parsed.renewalPlanCode }, include: { activeVersion: true } });
      const version = plan?.activeVersion;
      if (!plan || !version || plan.status !== "ACTIVE" || version.effectiveFrom > window.start) {
        throw new PlatformBillingError("The replacement plan must be published by the renewal start.", 409, "CONFLICT");
      }
      const replacement = planVersionConfigurationSchema.parse(version.configuration);
      includedStorage = replacement.limits.storageBytes;
      if (replacement.pricing.currency !== subscription.currency || !replacement.billingCycles.includes(cycle)) {
        throw new PlatformBillingError("Choose a replacement plan supporting the same currency and billing cycle.", 409, "CONFLICT");
      }
      await assertPlatformPlanUsage(tx, subscription.schoolId, replacement);
      const quote = await quotePlatformPlan(tx, subscription.schoolId, replacement, cycle, new Date());
      nextPlan = { planVersionId: version.id, planCode: plan.code, basePriceMinor: quote.price,
        ...(quote.usage ? { activeStudentCount: quote.usage.activeStudentCount, usageMeasuredAt: quote.usage.measuredAt.toISOString() } : {}) };
    }
    if (parsed.renewal && !nextPlan && !agreement && configuration.pricing.model !== "FIXED") {
      await tx.$queryRaw`SELECT set_config('app.current_school_id', ${subscription.schoolId}, true)`;
      await assertPlatformPlanUsage(tx, subscription.schoolId, configuration);
      const quote = await quotePlatformPlan(tx, subscription.schoolId, configuration, cycle, new Date());
      nextPlan = { planVersionId: subscription.planVersionId, planCode: subscription.planVersion.plan.code, basePriceMinor: quote.price,
        ...(quote.usage ? { activeStudentCount: quote.usage.activeStudentCount, usageMeasuredAt: quote.usage.measuredAt.toISOString() } : {}) };
    }
    const baseCharge = nextPlan ? BigInt(nextPlan.basePriceMinor) : agreed;
    const description = ((nextPlan?.planCode ?? configuration.name) + " · " + cycle).slice(0, 200);
    const addOns = await tx.$queryRaw<Array<{ code: string; name: string; quantity: number; unit_minor: string; storage_gib: number | null }>>`
      SELECT a.code, a.name, a.quantity, a.unit_minor, c.storage_gib FROM billing_subscription_add_ons a
        JOIN billing_add_on_catalog c ON c.code = a.code WHERE a.subscription_id = ${subscription.id}::uuid
        AND school_id = ${subscription.schoolId}::uuid AND quantity > 0 ORDER BY a.code`;
    if (includedStorage == null && addOns.some(item => item.storage_gib !== null)) {
      await tx.$queryRaw`SELECT set_config('app.current_school_id', ${subscription.schoolId}, true)`;
      const [override] = await tx.$queryRaw<Array<{ base: string | null }>>`
        SELECT selection->'storage'->>'baseGiB' AS base FROM school_access_plans WHERE school_id=${subscription.schoolId}::uuid`;
      if (override?.base == null) throw new PlatformBillingError(
        "Set a finite storage allowance or remove storage packs before invoicing.", 409, "CONFLICT");
    }
    if (addOns.length > 99) throw new PlatformBillingError("Review the subscription's add-on count before invoicing.", 409, "CONFLICT");
    const lines = [{ description, quantity: 1, unitPrice: { currency: subscription.currency, amountMinor: baseCharge } },
      ...addOns.map((item) => ({ description: item.name + (item.storage_gib ? " · " + item.storage_gib + " GiB" : "") + " (" + item.code + ")", quantity: item.quantity,
        unitPrice: { currency: subscription.currency, amountMinor: BigInt(item.unit_minor) } }))];
    const undiscounted = lines.reduce((sum, item) => sum + item.unitPrice.amountMinor * BigInt(item.quantity), 0n);
    let discount: DiscountConfiguration | undefined;
    let couponId: string | undefined;
    if (parsed.couponCode) {
      const [locked] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM coupons WHERE code = ${parsed.couponCode} FOR UPDATE`;
      const coupon = locked ? await tx.coupon.findUnique({ where: { id: locked.id } }) : null;
      const now = new Date();
      const eligibleSchools = z.object({ schoolIds: z.array(z.uuid()) }).passthrough().safeParse(coupon?.metadata);
      if (!coupon || !coupon.isActive || coupon.startsAt > now || coupon.expiresAt <= now ||
        (coupon.currency && coupon.currency !== subscription.currency) ||
        (coupon.minimumAmountMinor && undiscounted < BigInt(coupon.minimumAmountMinor)) ||
        (coupon.schoolSpecific && (!eligibleSchools.success || !eligibleSchools.data.schoolIds.includes(subscription.schoolId)))) {
        throw new PlatformBillingError("This coupon is unavailable for the school and invoice.", 409, "CONFLICT");
      }
      const [counts] = await tx.$queryRaw<Array<{ total: number; for_school: number }>>`
        SELECT count(*)::int AS total, count(*) FILTER (WHERE r.school_id = ${subscription.schoolId}::uuid)::int AS for_school
        FROM coupon_redemptions r LEFT JOIN billing_invoices i ON i.id = r.invoice_id AND i.school_id = r.school_id
        WHERE r.coupon_id = ${coupon.id}::uuid AND (i.status IS NULL OR i.status <> 'VOID')`;
      const total = counts?.total ?? 0, forSchool = counts?.for_school ?? 0;
      if ((coupon.maxRedemptions !== null && total >= coupon.maxRedemptions) ||
        (coupon.maxRedemptionsPerSchool !== null && forSchool >= coupon.maxRedemptionsPerSchool)) {
        throw new PlatformBillingError("The coupon redemption limit has been reached.", 409, "CONFLICT");
      }
      if (coupon.kind === "FIXED" && coupon.fixedMinor !== null) {
        discount = { kind: "FIXED", currency: subscription.currency, amountMinor: BigInt(coupon.fixedMinor) };
      } else if (coupon.kind === "PERCENTAGE" && coupon.valueBasisPoints !== null) {
        discount = { kind: "PERCENTAGE", currency: subscription.currency, basisPoints: coupon.valueBasisPoints };
      } else throw new PlatformBillingError("The coupon configuration is invalid.", 409, "CONFLICT");
      couponId = coupon.id;
    }
    const [configuredTax] = await tx.$queryRaw<Array<{ settings: unknown }>>`
      SELECT settings FROM company_school_invoice_tax WHERE school_id = ${subscription.schoolId}::uuid`;
    const tax = configuredTax ? invoiceTaxSettings.parse(configuredTax.settings) : null;
    const totals = (() => {
      try {
        return calculateInvoiceDraftTotals({ currency: subscription.currency, lines, discount,
          taxMode: tax?.mode ?? "EXCLUSIVE", taxRates: tax ? [{ key: tax.code, basisPoints: tax.basisPoints }] : [],
        });
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        throw new PlatformBillingError("The invoice amount or discount exceeds the supported range.", 409, "CONFLICT");
      }
    })();
    if (couponId && (totals.discountMinor <= 0n || totals.totalMinor <= 0n)) {
      throw new PlatformBillingError("Use a coupon that leaves a positive invoice balance.", 409, "CONFLICT");
    }
    const invoiceNumber = await nextPlatformNumber(tx, {
      seriesKey: "BILLING_INVOICE",
      prefix: process.env.BILLING_INVOICE_PREFIX ?? "INV-",
      padding: 6,
    });
    const [company] = await tx.$queryRaw<Array<{ name: string | null; brand: string | null; header: string | null; tax: string | null; address: string | null }>>`
      SELECT profile->>'companyName' AS name, profile->>'brandName' AS brand, profile->>'invoiceHeader' AS header,
        profile->>'taxRegistration' AS tax, profile->>'address' AS address FROM company_admin_profile WHERE id = 'company'
    `;
    await tx.$queryRaw`SELECT set_config('app.current_school_id', ${subscription.schoolId}, true)`;
    const customer = await tx.school.findUnique({ where: { id: subscription.schoolId }, select: {
      name: true, billingProfile: { select: { legalName: true, addressLine1: true, addressLine2: true, city: true,
        stateProvince: true, countryCode: true, postalCode: true, gstin: true } },
    } });
    if (!customer) throw new PlatformBillingError("The school billing identity is unavailable.", 409, "CONFLICT");
    const profile = customer.billingProfile;
    const customerSnapshot = {
      name: profile?.legalName ?? customer.name,
      address: [profile?.addressLine1, profile?.addressLine2, profile?.city, profile?.stateProvince, profile?.postalCode, profile?.countryCode].filter(Boolean).join(", ") || null,
      tax: profile?.gstin ?? null,
    };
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
          purpose: parsed.renewal ? "RENEWAL" : "SUBSCRIPTION",
          planName: nextPlan?.planCode ?? configuration.name,
          ...(nextPlan ? { nextPlan } : {}),
          billingCycle: subscription.billingCycle,
          agreedPriceMinor: baseCharge.toString(),
          subscriptionQuote: subscription.snapshot,
          customer: customerSnapshot,
          addOns,
          ...(tax ? { tax, taxLines: totals.taxLines.map((line) => ({ ...line, amountMinor: line.amountMinor.toString() })) } : {}),
          ...(couponId ? { couponCode: parsed.couponCode, couponId } : {}),
          ...(company ? { company } : {}),
        },
        subtotalMinor: totals.subtotalMinor.toString(),
        discountMinor: totals.discountMinor.toString(),
        taxMinor: totals.taxMinor.toString(),
        totalMinor: totals.totalMinor.toString(),
        paidMinor: "0",
        dueDate: parsed.dueDate ? new Date(parsed.dueDate) : null,
        periodStart: window.start,
        periodEnd: window.endExclusive,
        items: {
          create: totals.lines.map((line) => ({ description: line.description, quantity: line.quantity,
            unitMinor: line.unitPriceMinor.toString(), lineMinor: line.lineTotalMinor.toString() })),
        },
      },
    });
    if (couponId) await tx.couponRedemption.create({ data: {
      couponId, schoolId: subscription.schoolId, invoiceId: invoice.id,
      currency: invoice.currency, discountMinor: totals.discountMinor.toString(),
    } });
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
  const parsed = parse(manualPaymentInputSchema.extend({ submissionId: z.uuidv4().optional() }), input, "The manual payment is invalid.");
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

    // A retry of the same form uses the same ID. The invoice lock serializes concurrent submissions.
    const paymentId = parsed.submissionId ?? randomUUID();
    if (parsed.submissionId && await tx.billingPayment.findUnique({ where: { id: paymentId }, select: { id: true } })) {
      throw new PlatformBillingError("Payment already recorded. Check the payments list before submitting again.", 409, "CONFLICT");
    }
    if (parsed.transactionRef && await tx.manualPayment.findFirst({
      where: { schoolId: parsed.schoolId, transactionRef: parsed.transactionRef }, select: { id: true },
    })) {
      throw new PlatformBillingError("This school already has a payment with that reference.", 409, "CONFLICT");
    }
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

    const confirmedAt = new Date();
    await tx.billingPayment.update({
      where: { id: payment.id },
      data: {
        status: "CAPTURED",
        capturedAt: confirmedAt,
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
    await recordSalesPartnerCollection(tx, {
      schoolId: invoice.schoolId,
      subscriptionId: invoice.subscriptionId,
      invoiceId: invoice.id,
      paymentId: payment.id,
      currency: invoice.currency,
      totalMinor: invoice.totalMinor,
      subtotalMinor: invoice.subtotalMinor,
      discountMinor: invoice.discountMinor,
      paidBeforeMinor: BigInt(invoice.paidMinor),
      collectedNowMinor: amount,
      confirmedAt,
      snapshot: invoice.snapshot,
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
    submissionId: z.uuidv4().optional(),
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
    if (!payment || payment.status !== "CAPTURED" || !payment.capturedAt || payment.reversedAt) {
      throw new PlatformBillingError("Refundable captured payment not found.", 404, "NOT_FOUND");
    }
    const amount = BigInt(parsed.amountMinor);
    if (parsed.submissionId && payment.refunds.some((item) => item.id === parsed.submissionId)) {
      throw new PlatformBillingError("Refund already requested. Check the refunds list before submitting again.", 409, "CONFLICT");
    }
    const refundable = refundableBalance(payment);
    if (amount <= 0n || amount > refundable) {
      throw new PlatformBillingError("Refund amount exceeds the refundable balance.", 409, "CONFLICT");
    }
    if (parsed.invoiceId) {
      const allocation = payment.allocations.find((item) => item.invoiceId === parsed.invoiceId);
      if (!allocation) throw new PlatformBillingError("The payment was not allocated to this invoice.", 409, "CONFLICT");
    }
    const refund = await tx.billingRefund.create({
      data: {
        id: parsed.submissionId ?? randomUUID(),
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

function refundableBalance(payment: {
  amountMinor: string;
  refunds: Array<{ status: string; amountMinor: string }>;
}) {
  const used = payment.refunds.reduce((sum, refund) =>
    ["REQUESTED", "APPROVED", "PROCESSING", "COMPLETED"].includes(refund.status)
      ? sum + BigInt(refund.amountMinor) : sum, 0n);
  const remaining = BigInt(payment.amountMinor) - used;
  return remaining > 0n ? remaining : 0n;
}

function matchingSchool(query: string): Prisma.SchoolWhereInput {
  const match = { contains: query, mode: "insensitive" as const };
  return { OR: [{ name: match }, { schoolCode: match }] };
}

export async function getPlatformSubscriptionDirectory(
  actor: VerifiedPlatformActor,
  input: unknown = {},
) {
  const parsed = parse(z.object({
    page: z.coerce.number().int().min(0).max(10_000).default(0),
    record: z.uuid().optional(),
    schoolId: z.uuid().optional(),
    q: z.string().trim().max(100).optional(),
    status: z.enum(billingStatuses.subscriptions).optional(),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  }).strict(), input, "The subscription filters are invalid.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.subscriptions.view");
    const where: Prisma.SchoolSubscriptionWhereInput = {
      id: parsed.record, schoolId: parsed.schoolId,
      ...(parsed.q && { school: { is: matchingSchool(parsed.q) } }),
      ...(parsed.status === "renewing" ? { cancelAtPeriodEnd: false, status: { in: ["ACTIVE", "TRIALING", "PAST_DUE", "GRACE_PERIOD"] },
        renewalAt: { gte: new Date(), lt: new Date(Date.now() + 30 * 86_400_000) } } : { status: parsed.status }),
    };
    const [total, items] = await Promise.all([
      tx.schoolSubscription.count({ where }),
      tx.schoolSubscription.findMany({
        where,
        include: {
          school: { select: { id: true, name: true, schoolCode: true } },
          planVersion: { select: { version: true, plan: { select: { code: true } } } },
        },
        orderBy: parsed.status === "renewing"
          ? [{ renewalAt: "asc" }, { id: "asc" }]
          : [{ updatedAt: "desc" }, { id: "desc" }],
        skip: parsed.page * parsed.pageSize,
        take: parsed.pageSize,
      }),
    ]);
    const addOns = items.length ? await tx.$queryRaw<Array<{ subscription_id: string; code: string; quantity: number; name: string; unit_minor: string }>>`
      SELECT subscription_id, code, quantity, name, unit_minor FROM billing_subscription_add_ons
      WHERE subscription_id = ANY(ARRAY[${Prisma.join(items.map((item) => item.id))}]::uuid[]) AND quantity > 0 ORDER BY code` : [];
    return { items: items.map((item) => ({ ...item, addOns: addOns.filter((row) => row.subscription_id === item.id) })),
      total, page: parsed.page, pageSize: parsed.pageSize };
  }, { maxWait: 15_000, timeout: 30_000 });
}

export async function getPlatformInvoiceDirectory(
  actor: VerifiedPlatformActor,
  input: unknown = {},
) {
  const parsed = parse(z.object({
    page: z.coerce.number().int().min(0).max(10_000).default(0),
    record: z.uuid().optional(),
    schoolId: z.uuid().optional(),
    q: z.string().trim().max(100).optional(),
    status: z.enum(billingStatuses.invoices).optional(),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  }).strict(), input, "The invoice filters are invalid.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.invoices.view");
    const where: Prisma.BillingInvoiceWhereInput = { id: parsed.record, schoolId: parsed.schoolId,
      ...(parsed.q && { OR: [{ school: { is: matchingSchool(parsed.q) } }, { invoiceNumber: { contains: parsed.q, mode: "insensitive" as const } }] }),
      ...(parsed.status === "outstanding" ? { status: { in: ["ISSUED", "PARTIALLY_PAID", "OVERDUE"] } } : { status: parsed.status }),
    };
    const [total, items] = await Promise.all([
      tx.billingInvoice.count({ where }),
      tx.billingInvoice.findMany({
        where,
        include: { school: { select: { id: true, name: true, schoolCode: true } } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: parsed.page * parsed.pageSize,
        take: parsed.pageSize,
      }),
    ]);
    return { items, total, page: parsed.page, pageSize: parsed.pageSize };
  }, { maxWait: 15_000, timeout: 30_000 });
}

const paymentLinkInputSchema = z.object({
  invoiceId: z.uuid(),
  expiryDays: z.coerce.number().int().min(1).max(180).default(30),
}).strict();

export async function getPlatformPaymentLinkDirectory(actor: VerifiedPlatformActor) {
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.payment_links.manage");
    const now = new Date();
    await tx.$executeRaw`UPDATE billing_payment_links SET status = 'EXPIRED', updated_at = CURRENT_TIMESTAMP
      WHERE status = 'CREATED' AND expires_at <= ${now}`;
    const [items, payableInvoices] = await Promise.all([
      tx.$queryRaw<Array<{ id: string; providerLinkId: string; shortUrl: string; status: string; amountMinor: string;
        currency: string; expiresAt: Date | null; createdAt: Date; paidAt: Date | null; invoiceId: string;
        invoiceNumber: string; invoiceStatus: string; invoiceTotalMinor: string; invoicePaidMinor: string;
        invoiceCurrency: string; schoolId: string; schoolName: string; schoolCode: string }>>`
        SELECT l.id, l.provider_link_id AS "providerLinkId", l.short_url AS "shortUrl", l.status,
          l.amount_minor AS "amountMinor", l.currency, l.expires_at AS "expiresAt", l.created_at AS "createdAt", l.paid_at AS "paidAt",
          i.id AS "invoiceId", i.invoice_number AS "invoiceNumber", i.status::text AS "invoiceStatus",
          i.total_minor AS "invoiceTotalMinor", i.paid_minor AS "invoicePaidMinor", i.currency AS "invoiceCurrency",
          s.id AS "schoolId", s.name AS "schoolName", s.school_code AS "schoolCode"
        FROM billing_payment_links l JOIN billing_invoices i ON i.id = l.invoice_id AND i.school_id = l.school_id
        JOIN schools s ON s.id = l.school_id ORDER BY l.created_at DESC, l.id DESC LIMIT 50` ,
      tx.billingInvoice.findMany({
        where: { status: { in: ["ISSUED", "PARTIALLY_PAID", "OVERDUE"] }, issueDate: { not: null } },
        include: { school: { select: { id: true, name: true, schoolCode: true } } },
        orderBy: { dueDate: "asc" }, take: 100,
      }),
    ]);
    return {
      items: items.map((item) => ({ id: item.id, providerLinkId: item.providerLinkId, shortUrl: item.shortUrl,
        status: item.status, amountMinor: item.amountMinor, currency: item.currency, expiresAt: item.expiresAt,
        createdAt: item.createdAt, paidAt: item.paidAt, outstandingMinor: (BigInt(item.invoiceTotalMinor) - BigInt(item.invoicePaidMinor)).toString(),
        invoice: { id: item.invoiceId, invoiceNumber: item.invoiceNumber, status: item.invoiceStatus,
          totalMinor: item.invoiceTotalMinor, paidMinor: item.invoicePaidMinor, currency: item.invoiceCurrency,
          school: { id: item.schoolId, name: item.schoolName, schoolCode: item.schoolCode } } })),
      payableInvoices: payableInvoices.filter((invoice) => BigInt(invoice.totalMinor) > BigInt(invoice.paidMinor))
        .map((invoice) => ({ id: invoice.id, invoiceNumber: invoice.invoiceNumber, school: invoice.school,
          currency: invoice.currency, outstandingMinor: (BigInt(invoice.totalMinor) - BigInt(invoice.paidMinor)).toString(), dueDate: invoice.dueDate })),
    };
  });
}

export async function createPlatformPaymentLink(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = parse(paymentLinkInputSchema, input, "The payment link request is invalid.");
  if (process.env.BILLING_GATEWAY_ENABLED !== "true" || process.env.BILLING_MODE !== "test") {
    throw new PlatformBillingError("Payment link creation is unavailable until the Razorpay test gateway is configured.", 503, "GATEWAY_UNAVAILABLE");
  }
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.payment_links.manage");
    await tx.$queryRaw`SELECT id FROM billing_invoices WHERE id = ${parsed.invoiceId}::uuid FOR UPDATE`;
    const invoice = await tx.billingInvoice.findUnique({
      where: { id: parsed.invoiceId }, include: { school: { select: { id: true, name: true, schoolCode: true } } },
    });
    if (!invoice?.issueDate || !["ISSUED", "PARTIALLY_PAID", "OVERDUE"].includes(invoice.status)) {
      throw new PlatformBillingError("Only an issued invoice with an outstanding balance can receive a payment link.", 409, "CONFLICT");
    }
    const outstandingMinor = BigInt(invoice.totalMinor) - BigInt(invoice.paidMinor);
    if (outstandingMinor <= 0n) throw new PlatformBillingError("This invoice is already settled.", 409, "CONFLICT");
    if (outstandingMinor > BigInt(Number.MAX_SAFE_INTEGER)) throw new PlatformBillingError("The invoice amount exceeds the provider's exact minor-unit range.", 409, "CONFLICT");

    const now = new Date();
    const [previous] = await tx.$queryRaw<Array<{ id: string; providerLinkId: string; shortUrl: string; status: string;
      amountMinor: string; currency: string; expiresAt: Date | null }>>`
      SELECT id, provider_link_id AS "providerLinkId", short_url AS "shortUrl", status, amount_minor AS "amountMinor",
        currency, expires_at AS "expiresAt" FROM billing_payment_links
      WHERE invoice_id = ${invoice.id}::uuid AND school_id = ${invoice.schoolId}::uuid AND status = 'CREATED'
      ORDER BY created_at DESC LIMIT 1 FOR UPDATE`;
    if (previous?.expiresAt && previous.expiresAt <= now) {
      await tx.$executeRaw`UPDATE billing_payment_links SET status = 'EXPIRED', updated_at = CURRENT_TIMESTAMP WHERE id = ${previous.id}::uuid`;
    } else if (previous) {
      if (BigInt(previous.amountMinor) === outstandingMinor && previous.currency === invoice.currency) return previous;
      throw new PlatformBillingError("Cancel the existing payment link before creating a replacement for the updated invoice balance.", 409, "ACTIVE_LINK_EXISTS");
    }

    const id = randomUUID();
    const expiresAt = new Date(now.getTime() + parsed.expiryDays * 86_400_000);
    let response;
    try {
      response = await createRazorpayPaymentLink({
        amountMinor: outstandingMinor, currency: invoice.currency, referenceId: id,
        description: `Arclivo subscription invoice ${invoice.invoiceNumber}`,
        expiresAt, notes: { invoiceId: invoice.id, schoolId: invoice.schoolId },
      });
    } catch {
      throw new PlatformBillingError("Razorpay could not create the payment link.", 503, "GATEWAY_UNAVAILABLE");
    }
    if (!response.enabled) throw new PlatformBillingError("Razorpay test mode is unavailable.", 503, "GATEWAY_UNAVAILABLE");
    let providerLink;
    try { providerLink = parseRazorpayPaymentLinkSnapshot(response.data); }
    catch { throw new PlatformBillingError("Razorpay returned an invalid payment link.", 502, "GATEWAY_RESPONSE_INVALID"); }
    if (providerLink.status !== "CREATED" || providerLink.amountMinor !== outstandingMinor || providerLink.currency !== invoice.currency) {
      throw new PlatformBillingError("Razorpay returned a payment link with unexpected invoice terms.", 502, "GATEWAY_RESPONSE_INVALID");
    }
    const [link] = await tx.$queryRaw<Array<{ id: string; schoolId: string; invoiceId: string; providerLinkId: string;
      shortUrl: string; status: string; amountMinor: string; currency: string; expiresAt: Date | null }>>`
      INSERT INTO billing_payment_links (id, school_id, invoice_id, provider_link_id, short_url, status, amount_minor, currency, expires_at, created_by)
      VALUES (${id}::uuid, ${invoice.schoolId}::uuid, ${invoice.id}::uuid, ${providerLink.id}, ${providerLink.shortUrl},
        'CREATED', ${providerLink.amountMinor.toString()}, ${providerLink.currency}, ${providerLink.expiresAt ?? expiresAt}, ${actor.userId}::uuid)
      RETURNING id, school_id AS "schoolId", invoice_id AS "invoiceId", provider_link_id AS "providerLinkId",
        short_url AS "shortUrl", status, amount_minor AS "amountMinor", currency, expires_at AS "expiresAt"`;
    if (!link) throw new PlatformBillingError("The payment link could not be stored.", 503, "PERSISTENCE_FAILED");
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "billing.payment_link.created", entityType: "BillingPaymentLink", entityId: link.id,
      metadata: { schoolId: invoice.schoolId, invoiceId: invoice.id, amountMinor: link.amountMinor, currency: link.currency },
    });
    return link;
  }, { maxWait: 15_000, timeout: 30_000 });
}

export async function cancelPlatformPaymentLink(actor: VerifiedPlatformActor, paymentLinkId: string) {
  if (!z.uuid().safeParse(paymentLinkId).success) throw new PlatformBillingError("The payment link reference is invalid.", 400, "INVALID_INPUT");
  if (process.env.BILLING_GATEWAY_ENABLED !== "true" || process.env.BILLING_MODE !== "test") {
    throw new PlatformBillingError("Payment link cancellation is unavailable until the Razorpay test gateway is configured.", 503, "GATEWAY_UNAVAILABLE");
  }
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.payment_links.manage");
    const [current] = await tx.$queryRaw<Array<{ id: string; invoiceId: string; providerLinkId: string; status: string }>>`
      SELECT id, invoice_id AS "invoiceId", provider_link_id AS "providerLinkId", status
      FROM billing_payment_links WHERE id = ${paymentLinkId}::uuid FOR UPDATE`;
    if (!current) throw new PlatformBillingError("The payment link was not found.", 404, "NOT_FOUND");
    if (current.status !== "CREATED") throw new PlatformBillingError("Only an unpaid active link can be cancelled.", 409, "CONFLICT");
    let response;
    try { response = await cancelRazorpayPaymentLink(current.providerLinkId); }
    catch { throw new PlatformBillingError("Razorpay could not cancel the payment link.", 503, "GATEWAY_UNAVAILABLE"); }
    if (!response.enabled) throw new PlatformBillingError("Razorpay test mode is unavailable.", 503, "GATEWAY_UNAVAILABLE");
    try {
      if (parseRazorpayPaymentLinkSnapshot(response.data).status !== "CANCELLED") throw new Error();
    } catch { throw new PlatformBillingError("Razorpay did not confirm payment link cancellation.", 502, "GATEWAY_RESPONSE_INVALID"); }
    const cancelled = await tx.$queryRaw<Array<{ id: string }>>`UPDATE billing_payment_links
      SET status = 'CANCELLED', cancelled_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
      WHERE id = ${current.id}::uuid AND status = 'CREATED' RETURNING id`;
    if (cancelled.length !== 1) throw new PlatformBillingError("The payment link changed while it was being cancelled.", 409, "CONFLICT");
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "billing.payment_link.cancelled", entityType: "BillingPaymentLink", entityId: current.id,
      metadata: { invoiceId: current.invoiceId, providerLinkId: current.providerLinkId },
    });
    return { id: current.id, status: "CANCELLED" as const };
  }, { maxWait: 15_000, timeout: 30_000 });
}

export async function getPlatformPaymentDirectory(
  actor: VerifiedPlatformActor,
  input: unknown = {},
) {
  const parsed = parse(z.object({
    page: z.coerce.number().int().min(0).max(10_000).default(0),
    record: z.uuid().optional(),
    schoolId: z.uuid().optional(),
    q: z.string().trim().max(100).optional(),
    status: z.enum(billingStatuses.payments).optional(),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  }).strict(), input, "The payment filters are invalid.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.payments.view");
    const where: Prisma.BillingPaymentWhereInput = { id: parsed.record, schoolId: parsed.schoolId,
      ...(parsed.q && { school: { is: matchingSchool(parsed.q) } }),
      ...(parsed.status === "pending" ? { manual: { is: { status: "PENDING_VERIFICATION" } } } : { status: parsed.status }),
    };
    const [total, items] = await Promise.all([
      tx.billingPayment.count({ where }),
      tx.billingPayment.findMany({
        where,
        include: { school: { select: { id: true, name: true, schoolCode: true } }, manual: true,
          refunds: { select: { status: true, amountMinor: true } } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: parsed.page * parsed.pageSize,
        take: parsed.pageSize,
      }),
    ]);
    return { items: items.map(({ refunds, ...payment }) => ({
      ...payment, refundableMinor: refundableBalance({ amountMinor: payment.amountMinor, refunds }).toString(),
    })), total, page: parsed.page, pageSize: parsed.pageSize };
  }, { maxWait: 15_000, timeout: 30_000 });
}

export async function getPlatformRefundDirectory(
  actor: VerifiedPlatformActor,
  input: unknown = {},
) {
  const parsed = parse(z.object({
    page: z.coerce.number().int().min(0).max(10_000).default(0),
    record: z.uuid().optional(),
    schoolId: z.uuid().optional(),
    q: z.string().trim().max(100).optional(),
    status: z.enum(billingStatuses.refunds).optional(),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  }).strict(), input, "The refund filters are invalid.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.refunds.request");
    const where: Prisma.BillingRefundWhereInput = { id: parsed.record, schoolId: parsed.schoolId,
      ...(parsed.q && { payment: { is: { school: { is: matchingSchool(parsed.q) } } } }),
      status: parsed.status === "in-progress" ? { in: ["REQUESTED", "APPROVED", "PROCESSING"] } : parsed.status,
    };
    const [total, items] = await Promise.all([
      tx.billingRefund.count({ where }),
      tx.billingRefund.findMany({
        where,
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
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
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
    const [subscriptions, invoices, payments, refunds, recurringSubscriptions] = await Promise.all([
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
      tx.$queryRaw<Array<{ billingCycle: string; currency: string; amountMinor: string }>>`
        SELECT s.billing_cycle AS "billingCycle", s.currency::text AS "currency",
          (s.agreed_price_minor::numeric + COALESCE(SUM(a.unit_minor::numeric * a.quantity), 0))::text AS "amountMinor"
        FROM school_subscriptions s
        LEFT JOIN billing_subscription_add_ons a
          ON a.subscription_id = s.id AND a.school_id = s.school_id AND a.quantity > 0
        WHERE s.status = 'ACTIVE' AND s.current_period_end > CURRENT_TIMESTAMP
        GROUP BY s.id, s.billing_cycle, s.currency, s.agreed_price_minor
        ORDER BY s.currency, s.id
      `,
    ]);
    const recurringSnapshots = recurringSubscriptions.map((row) => ({
      status: "ACTIVE" as const,
      recurring: true,
      currency: row.currency,
      amountPerCycleMinor: BigInt(row.amountMinor),
      cycle: z.enum(billingCycles).parse(row.billingCycle),
    }));
    const recurringRevenue = {
      mrr: [...calculateMrrByCurrency(recurringSnapshots)]
        .map(([currency, amount]) => ({ currency, amountMinor: amount.toString() })),
      arr: [...calculateArrByCurrency(recurringSnapshots)]
        .map(([currency, amount]) => ({ currency, amountMinor: amount.toString() })),
      definition: "Active subscription base and recurring add-ons normalized to monthly and annual value. Excludes setup fees, invoice taxes, and invoice-specific discounts.",
    };
    return {
      definitions: {
        mrr: recurringRevenue.definition,
        arr: recurringRevenue.definition,
        collectedPayments: "CAPTURED manual and provider payments only.",
        outstandingInvoices: "Unpaid balances on issued, partially paid and overdue invoices.",
      },
      recurringRevenue,
      subscriptions: subscriptions.map((row) => ({ status: row.status, count: Number(row.count) })),
      invoices: invoices.map((row) => ({ ...row, count: Number(row.count) })),
      payments: payments.map((row) => ({ ...row, count: Number(row.count) })),
      refunds: refunds.map((row) => ({ ...row, count: Number(row.count) })),
    };
  }, { maxWait: 15_000, timeout: 30_000 });
}

export async function confirmPlatformSubscriptionRenewal(actor: VerifiedPlatformActor, input: unknown) {
  const data = parse(z.object({
    subscriptionId: z.uuid(), invoiceNumber: z.string().trim().min(1).max(80),
    reason: z.string().trim().min(5).max(500), confirm: z.literal(true),
  }).strict(), input, "Enter the renewal invoice number and confirm the decision.");
  const outcome = await transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.subscriptions.manage");
    const candidate = await tx.schoolSubscription.findUnique({ where: { id: data.subscriptionId }, select: { schoolId: true } });
    if (!candidate) throw new PlatformBillingError("Subscription not found.", 404, "NOT_FOUND");
    await tx.$queryRaw`SELECT set_config('app.current_school_id', ${candidate.schoolId}, true)`;
    const [school] = await tx.$queryRaw<Array<{ status: string }>>`SELECT status::text FROM schools WHERE id = ${candidate.schoolId}::uuid FOR UPDATE`;
    if (!school || ["ARCHIVED", "INACTIVE", "SUSPENDED"].includes(school.status)) {
      throw new PlatformBillingError("Review the school lifecycle before renewing.", 409, "CONFLICT");
    }
    await tx.$queryRaw`SELECT id FROM school_subscriptions WHERE id = ${data.subscriptionId}::uuid FOR UPDATE`;
    const sub = await tx.schoolSubscription.findUnique({ where: { id: data.subscriptionId } });
    if (!sub) throw new PlatformBillingError("Subscription not found.", 404, "NOT_FOUND");
    const invoiceFilter = { subscriptionId: sub.id, schoolId: sub.schoolId, invoiceNumber: data.invoiceNumber };
    const target = await tx.billingInvoice.findFirst({ where: invoiceFilter, select: { id: true } });
    const conflict = (message: string): never => { throw new PlatformBillingError(message, 409, "CONFLICT"); };
    if (!target) return conflict("Select a renewal invoice for this subscription.");
    await tx.$queryRaw`SELECT p.id FROM billing_payments p JOIN payment_allocations a
      ON a.payment_id = p.id AND a.school_id = p.school_id WHERE a.invoice_id = ${target.id}::uuid ORDER BY p.id FOR UPDATE OF p`;
    await tx.$queryRaw`SELECT id FROM billing_invoices WHERE id = ${target.id}::uuid FOR UPDATE`;
    const invoice = await tx.billingInvoice.findFirst({ where: invoiceFilter, include: {
      allocations: { include: { payment: { include: {
        refunds: { where: { status: { in: ["REQUESTED", "APPROVED", "PROCESSING", "COMPLETED"] } }, select: { id: true }, take: 1 },
      } } } },
    } });
    const next = getBillingPeriod(sub.currentPeriodEnd, z.enum(billingCycles).parse(sub.billingCycle));
    const now = new Date();
    const purpose = z.object({ purpose: z.literal("RENEWAL") }).passthrough().safeParse(invoice?.snapshot);
    if (!invoice || !purpose.success || invoice.status !== "PAID" || invoice.currency !== sub.currency ||
        !invoice.periodStart || !invoice.periodEnd) return conflict("A paid renewal invoice in the subscription currency is required.");
    if (invoice.periodStart.getTime() === sub.currentPeriodStart.getTime() &&
      invoice.periodEnd.getTime() === sub.currentPeriodEnd.getTime() && sub.status === "ACTIVE") {
      return { schoolId: sub.schoolId, currentPeriodEnd: sub.currentPeriodEnd };
    }
    if (sub.cancelAtPeriodEnd || !["ACTIVE", "GRACE_PERIOD", "PAST_DUE", "EXPIRED"].includes(sub.status) ||
      invoice.periodStart.getTime() !== next.start.getTime() || invoice.periodEnd.getTime() !== next.endExclusive.getTime() ||
      now < next.start || now >= next.endExclusive) return conflict("The paid renewal must cover the next period and that period must have started.");
    const other = await tx.schoolSubscription.count({ where: { schoolId: sub.schoolId, id: { not: sub.id },
      status: { in: ["ACTIVE", "TRIALING", "PENDING_PAYMENT", "GRACE_PERIOD", "PAST_DUE"] } } });
    if (other) return conflict("Review the other current subscription before renewing this one.");
    const collected = invoice.allocations.reduce((total, allocation) => {
      const payment = allocation.payment;
      return payment.status === "CAPTURED" && payment.currency === invoice.currency &&
        payment.capturedAt && !payment.reversedAt && !payment.refunds.length ? total + BigInt(allocation.amountMinor) : total;
    }, 0n);
    if (collected <= 0n || collected !== BigInt(invoice.totalMinor) || collected !== BigInt(invoice.paidMinor)) {
      return conflict("The invoice must be fully covered by captured payments without active refunds.");
    }
    const change = z.object({ nextPlan: z.object({
      planVersionId: z.uuid(), planCode: z.string(), basePriceMinor: z.string().regex(/^[0-9]{1,19}$/),
      activeStudentCount: z.number().int().optional(), usageMeasuredAt: z.iso.datetime().optional(),
    }).optional() }).passthrough().parse(invoice.snapshot).nextPlan;
    if (change) {
      const version = await tx.planVersion.findUnique({ where: { id: change.planVersionId } });
      if (!version || change.basePriceMinor !== z.object({ agreedPriceMinor: z.string() }).passthrough().parse(invoice.snapshot).agreedPriceMinor) return conflict("The paid plan quote is unavailable.");
      await assertPlatformPlanUsage(tx, sub.schoolId, planVersionConfigurationSchema.parse(version.configuration));
    }
    await tx.schoolSubscription.update({ where: { id: sub.id }, data: {
      status: "ACTIVE", currentPeriodStart: next.start, currentPeriodEnd: next.endExclusive,
      renewalAt: next.endExclusive, graceEndsAt: null,
      ...(change ? { planVersionId: change.planVersionId, agreedPriceMinor: change.basePriceMinor,
        snapshot: { planCode: change.planCode, priceMinor: change.basePriceMinor, billingCycle: sub.billingCycle,
          ...(change.activeStudentCount !== undefined ? { activeStudentCount: change.activeStudentCount } : {}),
          ...(change.usageMeasuredAt ? { usageMeasuredAt: change.usageMeasuredAt } : {}) },
      } : {}),
    } });
    await tx.subscriptionEvent.create({ data: {
      schoolId: sub.schoolId, subscriptionId: sub.id, eventType: "SUBSCRIPTION_RENEWED", fromStatus: sub.status, toStatus: "ACTIVE",
      metadata: { invoiceId: invoice.id, previousPlanVersionId: sub.planVersionId, nextPlanVersionId: change?.planVersionId ?? sub.planVersionId, previousStart: sub.currentPeriodStart.toISOString(), previousEnd: sub.currentPeriodEnd.toISOString(), reason: data.reason },
    } });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "billing.subscription.renewed", entityType: "SchoolSubscription", entityId: sub.id,
      metadata: { schoolId: sub.schoolId, invoiceId: invoice.id, reason: data.reason },
    });
    return { schoolId: sub.schoolId, currentPeriodEnd: next.endExclusive };
  });
  return outcome;
}

export async function reconcilePlatformSubscriptionExpiry(actor: VerifiedPlatformActor, input: unknown) {
  const data = parse(z.object({ subscriptionId: z.uuid(), reason: z.string().trim().min(5).max(500), confirm: z.literal(true) }).strict(),
    input, "Select a subscription and confirm the expiry review.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.subscriptions.manage");
    await tx.$queryRaw`SELECT id FROM school_subscriptions WHERE id = ${data.subscriptionId}::uuid FOR UPDATE`;
    const sub = await tx.schoolSubscription.findUnique({ where: { id: data.subscriptionId },
      include: { planVersion: { select: { configuration: true } } } });
    if (!sub) throw new PlatformBillingError("Subscription not found.", 404, "NOT_FOUND");
    if (!["ACTIVE", "TRIALING", "PAST_DUE", "GRACE_PERIOD"].includes(sub.status)) return { status: sub.status };
    const trial = sub.status === "TRIALING";
    const end = trial ? sub.trialEndsAt : sub.currentPeriodEnd;
    const now = new Date();
    if (!end || end > now) throw new PlatformBillingError("The current period has not ended.", 409, "CONFLICT");
    const paid = !trial && await tx.billingInvoice.count({ where: {
      subscriptionId: sub.id, schoolId: sub.schoolId, status: "PAID", periodStart: end, periodEnd: { gt: now },
    } });
    if (paid) throw new PlatformBillingError("Review the paid renewal invoice before recording expiry.", 409, "CONFLICT");
    const config = planVersionConfigurationSchema.parse(sub.planVersion.configuration);
    const graceEnd = sub.graceEndsAt ?? new Date(end.getTime() + config.gracePeriodDays * 86_400_000);
    const status = sub.cancelAtPeriodEnd ? "CANCELLED" : !trial && graceEnd > now ? "GRACE_PERIOD" : "EXPIRED";
    if (status === sub.status) return { status };
    await tx.schoolSubscription.update({ where: { id: sub.id }, data: {
      status, graceEndsAt: status === "GRACE_PERIOD" ? graceEnd : null,
      ...(status === "CANCELLED" ? { cancelledAt: now, cancellationReason: data.reason, renewalAt: null } : {}),
    } });
    await tx.subscriptionEvent.create({ data: {
      subscriptionId: sub.id, schoolId: sub.schoolId, eventType: "SUBSCRIPTION_" + status, fromStatus: sub.status, toStatus: status,
      metadata: { reason: data.reason, periodEndedAt: end.toISOString() },
    } });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "billing.subscription." + status.toLowerCase(), entityType: "SchoolSubscription", entityId: sub.id,
      metadata: { schoolId: sub.schoolId, reason: data.reason },
    });
    return { status };
  });
}

export async function settlePlatformManualRefund(actor: VerifiedPlatformActor, input: unknown) {
  const data = parse(z.object({ refundId: z.uuid(), reference: z.string().trim().min(3).max(128),
    reason: z.string().trim().min(5).max(500), confirm: z.literal(true),
  }).strict(), input, "Confirm the completed bank transfer and enter a settlement reference.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.refunds.approve");
    const fail = (message: string): never => { throw new PlatformBillingError(message, 409, "CONFLICT"); };
    const initial = await tx.billingRefund.findUnique({ where: { id: data.refundId }, select: { paymentId: true } });
    if (!initial) return fail("Refund not found.");
    await tx.$queryRaw`SELECT id FROM billing_payments WHERE id = ${initial.paymentId}::uuid FOR UPDATE`;
    const [evidence] = await tx.$queryRaw<Array<{ settlement_reference: string | null }>>`
      SELECT settlement_reference FROM billing_refunds WHERE id = ${data.refundId}::uuid FOR UPDATE`;
    const refund = await tx.billingRefund.findUnique({ where: { id: data.refundId },
      include: { payment: { include: { allocations: true } } } });
    if (!refund) return fail("Refund not found.");
    if (refund.status === "COMPLETED" && evidence?.settlement_reference === data.reference) return { status: "COMPLETED" };
    if (refund.payment.provider !== "MANUAL" || refund.payment.status !== "CAPTURED" || refund.status !== "APPROVED" ||
        !refund.approvedBy || refund.approvedBy === refund.requestedBy) return fail("An independently approved manual refund is required.");
    const allocations = refund.payment.allocations;
    const invoiceId = refund.invoiceId ?? (allocations.length === 1 ? allocations[0]?.invoiceId : undefined);
    const allocation = allocations.find((row) => row.invoiceId === invoiceId);
    if (!allocation) return fail("Review the invoice allocation before recording the refund.");
    await tx.$queryRaw`SELECT id FROM billing_invoices WHERE id = ${allocation.invoiceId}::uuid FOR UPDATE`;
    const invoice = await tx.billingInvoice.findFirst({ where: { id: allocation.invoiceId, schoolId: refund.schoolId } });
    if (!invoice || invoice.currency !== refund.currency) return fail("Refund currency or invoice does not match.");
    await tx.$queryRaw`SELECT set_config('app.current_school_id', ${refund.schoolId}, true)`;
    const existing = await tx.billingCreditNote.findMany({ where: { invoiceId: invoice.id, schoolId: refund.schoolId },
      select: { amountMinor: true, snapshot: true } });
    const credited = existing.reduce((sum, row) => sum + BigInt(row.amountMinor), 0n);
    const forPayment = existing.filter((row) => z.object({ sourcePaymentId: z.literal(refund.paymentId) }).passthrough().safeParse(row.snapshot).success)
      .reduce((sum, row) => sum + BigInt(row.amountMinor), 0n);
    const amount = BigInt(refund.amountMinor);
    if (amount <= 0n || credited + amount > BigInt(invoice.paidMinor) ||
        forPayment + amount > BigInt(allocation.amountMinor)) return fail("The refund exceeds the paid invoice allocation.");
    await tx.$queryRaw`SELECT 1 AS acquired FROM pg_advisory_xact_lock(hashtextextended(${refund.schoolId} || ':' || lower(${data.reference}), 0))`;
    const duplicates = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM billing_refunds
      WHERE school_id = ${refund.schoolId}::uuid AND lower(settlement_reference) = lower(${data.reference})`;
    if (duplicates.length) return fail("This settlement reference is already recorded for the school.");
    const creditNumber = await nextPlatformNumber(tx, { seriesKey: "BILLING_CREDIT_NOTE", prefix: "CN-", padding: 6 });
    const creditId = randomUUID();
    const snapshot = { sourcePaymentId: refund.paymentId, sourceRefundId: refund.id, invoiceNumber: invoice.invoiceNumber };
    await tx.$executeRaw`INSERT INTO billing_credit_notes
      (id, school_id, invoice_id, refund_id, credit_number, currency, amount_minor, reason, snapshot)
      VALUES (${creditId}::uuid, ${refund.schoolId}::uuid, ${invoice.id}::uuid, ${refund.id}::uuid,
        ${creditNumber}, ${refund.currency}, ${refund.amountMinor}, ${data.reason}, ${JSON.stringify(snapshot)}::jsonb)`;
    await tx.$executeRaw`UPDATE billing_refunds SET status = 'COMPLETED', invoice_id = ${invoice.id}::uuid,
      completed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP, settlement_reference = ${data.reference} WHERE id = ${refund.id}::uuid`;
    await recordSalesPartnerRefundAdjustment(tx, {
      refundId: refund.id, schoolId: refund.schoolId, invoiceId: invoice.id,
      paymentId: refund.paymentId, refundAmountMinor: refund.amountMinor, currency: refund.currency,
    });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "billing.refund.settled", entityType: "BillingRefund", entityId: refund.id,
      metadata: { creditNoteId: creditId, creditNumber, invoiceId: invoice.id, reason: data.reason },
    });
    return { status: "COMPLETED", creditNumber };
  });
}

export function getPlatformCreditNotes(actor: VerifiedPlatformActor, input: unknown) {
  const query = parse(z.object({ schoolId: z.uuid().optional(), page: z.number().int().min(0).max(10000) }).strict(),
    input, "The credit note filters are invalid.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.invoices.view");
    const where = { schoolId: query.schoolId };
    if (query.schoolId) await tx.$queryRaw`SELECT set_config('app.current_school_id', ${query.schoolId}, true)`;
    const size = 30;
    const [total, rows] = await Promise.all([
      tx.billingCreditNote.count({ where }),
      tx.billingCreditNote.findMany({ where, orderBy: [{ issuedAt: "desc" }, { id: "desc" }],
        skip: query.page * size, take: size, select: {
          id: true, creditNumber: true, amountMinor: true, currency: true, issuedAt: true, reason: true,
          invoice: { select: { id: true, invoiceNumber: true } },
        } }),
    ]);
    return { rows, total, size };
  });
}

const couponForm = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,64}$/), kind: z.enum(["FIXED", "PERCENTAGE"]),
  value: z.string().regex(/^[0-9]{1,19}$/), currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/),
  starts: z.iso.date(), expires: z.iso.date(),
  limit: z.coerce.number().int().min(1).max(100000),
  perSchool: z.coerce.number().int().min(1).max(100000),
}).strict().refine((value) => value.starts < value.expires && value.perSchool <= value.limit);

export function managePlatformBillingCoupon(actor: VerifiedPlatformActor, input: unknown) {
  const deactivate = z.object({ couponId: z.uuid(), confirm: z.literal(true), reason: z.string().trim().min(5).max(500) }).strict().safeParse(input);
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.coupons.manage");
    if (deactivate.success) {
      const changed = await tx.coupon.updateMany({ where: { id: deactivate.data.couponId, isActive: true }, data: { isActive: false } });
      if (!changed.count) throw new PlatformBillingError("This coupon is unavailable or already inactive.", 409, "CONFLICT");
      await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
        action: "billing.coupon.deactivated", entityType: "Coupon", entityId: deactivate.data.couponId, metadata: { reason: deactivate.data.reason },
      });
      return { updated: true };
    }
    const data = parse(couponForm, input, "Enter valid dates, currency, discount and usage limits.");
    const amount = BigInt(data.value);
    if (amount <= 0n || amount > (data.kind === "FIXED" ? 9_223_372_036_854_775_807n : 9_999n)) {
      throw new PlatformBillingError("Enter a positive fixed amount or up to 9,999 percentage basis points.", 400, "INVALID_INPUT");
    }
    await tx.$queryRaw`SELECT 1 AS acquired FROM pg_advisory_xact_lock(hashtextextended('arclivo:coupon:' || ${data.code}, 0))`;
    if (await tx.coupon.count({ where: { code: data.code } })) throw new PlatformBillingError("This coupon code is already reserved.", 409, "CONFLICT");
    const coupon = await tx.coupon.create({ data: {
      code: data.code, kind: data.kind, currency: data.currency,
      fixedMinor: data.kind === "FIXED" ? amount.toString() : undefined,
      valueBasisPoints: data.kind === "PERCENTAGE" ? Number(amount) : undefined,
      startsAt: new Date(data.starts + "T00:00:00Z"), expiresAt: new Date(data.expires + "T00:00:00Z"),
      maxRedemptions: data.limit, maxRedemptionsPerSchool: data.perSchool,
    } });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "billing.coupon.created", entityType: "Coupon", entityId: coupon.id, metadata: { code: coupon.code, kind: coupon.kind },
    });
    return { id: coupon.id };
  });
}

export function getPlatformBillingCoupons(actor: VerifiedPlatformActor, page: number) {
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.coupons.manage");
    const size = 30;
    const [rows, total] = await Promise.all([tx.coupon.findMany({ skip: page * size, take: size,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }], include: { _count: { select: { redemptions: true } } } }), tx.coupon.count()]);
    return { rows, total, size };
  });
}


export function getPlatformCollectionReport(actor: VerifiedPlatformActor, input: unknown) {
  const data = parse(z.object({
    from: z.iso.date(), through: z.iso.date(), currency: z.string().regex(/^[A-Z]{3}$/).optional(),
  }).strict().refine(({ from, through }) => from <= through &&
    Date.parse(through) - Date.parse(from) <= 366 * 86_400_000), input, "Choose a date range of up to 367 days and a valid currency.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.payments.view");
    return tx.$queryRaw<Array<{ day: string; currency: string; collected: string; refunded: string; net: string }>>`
      WITH movements AS (
        SELECT captured_at AS occurred_at, currency, amount_minor::numeric AS collected, 0::numeric AS refunded
        FROM billing_payments WHERE status IN ('CAPTURED','REFUNDED') AND captured_at IS NOT NULL AND reversed_at IS NULL
        UNION ALL
        SELECT completed_at, currency, 0::numeric, amount_minor::numeric FROM billing_refunds
        WHERE status = 'COMPLETED' AND completed_at IS NOT NULL
      )
      SELECT to_char(occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, currency,
        sum(collected)::text AS collected, sum(refunded)::text AS refunded, (sum(collected) - sum(refunded))::text AS net
      FROM movements
      WHERE occurred_at >= (${data.from}::date::timestamp AT TIME ZONE 'UTC')
        AND occurred_at < ((${data.through}::date + 1)::timestamp AT TIME ZONE 'UTC')
        AND (${data.currency ?? null}::text IS NULL OR currency = ${data.currency ?? null})
      GROUP BY 1, 2 ORDER BY 1 DESC, 2
    `;
  });
}

export async function getPlatformInvoicePdf(actor: VerifiedPlatformActor, id: string) {
  if (!z.uuid().safeParse(id).success) throw new PlatformBillingError("Invalid invoice identifier.", 400, "INVALID_INPUT");
  const pdf = await transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.invoices.view");
    const invoice = await tx.billingInvoice.findUnique({ where: { id }, include: { items: { orderBy: { id: "asc" } } } });
    if (!invoice || !invoice.issueDate || invoice.status === "DRAFT") throw new PlatformBillingError("Issued invoice not found.", 404, "NOT_FOUND");
    await tx.$queryRaw`SELECT set_config('app.current_school_id', ${invoice.schoolId}, true)`;
    const school = await tx.school.findUnique({ where: { id: invoice.schoolId }, select: { name: true } });
    return { invoice: { ...invoice, issueDate: invoice.issueDate }, schoolName: school?.name ?? "School account" };
  });
  return { number: pdf.invoice.invoiceNumber, bytes: await renderIssuedInvoice(pdf.invoice, pdf.schoolName) };
}

const addOnCode = z.string().trim().toUpperCase().regex(/^[A-Z][A-Z0-9_]{1,39}$/);

export function getPlatformBillingAddOns(actor: VerifiedPlatformActor) {
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.plans.view");
    return tx.$queryRaw<Array<{ code: string; name: string; currency: string; billing_cycle: string; price_minor: string; storage_gib: number | null; active: boolean }>>`
      SELECT code, name, currency, billing_cycle, price_minor, storage_gib, active FROM billing_add_on_catalog ORDER BY active DESC, name, code LIMIT 100`;
  });
}

export function savePlatformBillingAddOn(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = parse(z.discriminatedUnion("operation", [
    z.object({ operation: z.literal("create"), code: addOnCode, name: z.string().trim().min(2).max(120),
      currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/), cycle: z.enum(billingCycles),
      storageGiB: z.union([z.literal(""), z.string().regex(/^[1-9]\d{0,6}$/).transform(Number), z.number()])
        .transform(value => value === "" ? undefined : value).pipe(z.number().int().min(1).max(1_000_000).optional()).optional(),
      priceMinor: z.string().regex(/^[0-9]{1,19}$/) }).strict(),
    z.object({ operation: z.literal("retire"), code: addOnCode, reason: z.string().trim().min(5).max(500), confirm: z.literal(true) }).strict(),
    z.object({ operation: z.literal("assign"), subscriptionId: z.uuid(), code: addOnCode,
      quantity: z.coerce.number().int().min(0).max(1000), reason: z.string().trim().min(5).max(500), confirm: z.literal(true) }).strict(),
  ]), input, "Enter valid add-on details and confirm the change.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, parsed.operation === "assign" ? "platform.subscriptions.manage" : "platform.billing.plans.publish");
    const fail = (message: string): never => { throw new PlatformBillingError(message, 409, "CONFLICT"); };
    if (parsed.operation === "create") {
      const amount = BigInt(parsed.priceMinor);
      if (amount <= 0n || amount > 9_223_372_036_854_775_807n) return fail("Enter a valid positive add-on price.");
      const inserted = await tx.$executeRaw`INSERT INTO billing_add_on_catalog (code, name, currency, billing_cycle, price_minor, storage_gib)
        VALUES (${parsed.code}, ${parsed.name}, ${parsed.currency}, ${parsed.cycle}, ${amount.toString()}, ${parsed.storageGiB ?? null}::int) ON CONFLICT (code) DO NOTHING`;
      if (!inserted) return fail("This add-on code is already reserved.");
    } else if (parsed.operation === "retire") {
      const retired = await tx.$executeRaw`UPDATE billing_add_on_catalog SET active = false WHERE code = ${parsed.code} AND active`;
      if (!retired) return fail("This add-on is already retired or unavailable.");
    } else {
      await tx.$queryRaw`SELECT id FROM school_subscriptions WHERE id = ${parsed.subscriptionId}::uuid FOR UPDATE`;
      const sub = await tx.schoolSubscription.findUnique({ where: { id: parsed.subscriptionId } });
      if (!sub || !["ACTIVE", "TRIALING", "PENDING_PAYMENT", "GRACE_PERIOD"].includes(sub.status)) return fail("Select an eligible subscription.");
      const [demo] = await tx.$queryRaw<Array<{ demo: boolean }>>`
        SELECT demo_expires_at IS NOT NULL AS demo FROM company_school_management WHERE school_id = ${sub.schoolId}::uuid`;
      if (demo?.demo) return fail("Demo subscriptions cannot receive commercial add-ons.");
      const [catalog] = await tx.$queryRaw<Array<{ name: string; price_minor: string; active: boolean; storage_gib: number | null }>>`
        SELECT name, price_minor, active, storage_gib FROM billing_add_on_catalog
        WHERE code = ${parsed.code} AND currency = ${sub.currency} AND billing_cycle = ${sub.billingCycle} FOR UPDATE`;
      if (!catalog || !catalog.active && parsed.quantity > 0) return fail("This add-on is unavailable for the subscription currency and cycle.");
      if (catalog.storage_gib && parsed.quantity > 0 && !storageSalesEnabled(sub.schoolId)) {
        const [current] = await tx.$queryRaw<Array<{quantity: number}>>`
          SELECT quantity FROM billing_subscription_add_ons WHERE subscription_id=${sub.id}::uuid AND code=${parsed.code}`;
        if (parsed.quantity > (current?.quantity ?? 0)) return fail("New storage purchases are paused for this school.");
      }
      const edited = await tx.$executeRaw`INSERT INTO billing_subscription_add_ons
        (school_id, subscription_id, code, quantity, name, unit_minor)
        VALUES (${sub.schoolId}::uuid, ${sub.id}::uuid, ${parsed.code}, ${parsed.quantity}, ${catalog.name}, ${catalog.price_minor})
        ON CONFLICT (subscription_id, code) DO UPDATE SET quantity = EXCLUDED.quantity`;
      if (!edited) return fail("The add-on assignment did not change.");
    }
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "billing.add_on." + parsed.operation, entityType: parsed.operation === "assign" ? "SchoolSubscription" : "BillingAddOn",
      entityId: parsed.operation === "assign" ? parsed.subscriptionId : parsed.code,
      metadata: { code: parsed.code, ...(parsed.operation === "create" ? {} : { reason: parsed.reason }),
        ...(parsed.operation === "assign" ? { quantity: parsed.quantity } : {}) },
    });
    return { updated: true };
  });
}


export async function getPlatformPaymentReceipt(actor: VerifiedPlatformActor, id: string) {
  if (!z.uuid().safeParse(id).success) throw new PlatformBillingError("Invalid payment identifier.", 400, "INVALID_INPUT");
  const data = await transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.payments.view");
    const payment = await tx.billingPayment.findUnique({ where: { id }, include: {
      manual: { select: { transactionRef: true } },
      allocations: { orderBy: { invoiceId: "asc" }, include: { invoice: { select: { invoiceNumber: true, snapshot: true, currency: true } } } },
    } });
    if (!payment?.capturedAt || !["CAPTURED", "REFUNDED"].includes(payment.status) || payment.reversedAt ||
      !payment.allocations.length || payment.allocations.some((row) => row.invoice.currency !== payment.currency) ||
      payment.allocations.reduce((sum, row) => sum + BigInt(row.amountMinor), 0n) !== BigInt(payment.amountMinor)) {
      throw new PlatformBillingError("A captured and reconciled payment is required.", 404, "NOT_FOUND");
    }
    await tx.$queryRaw`SELECT set_config('app.current_school_id', ${payment.schoolId}, true)`;
    const school = await tx.school.findUnique({ where: { id: payment.schoolId }, select: { name: true } });
    return { payment: { ...payment, capturedAt: payment.capturedAt }, schoolName: school?.name ?? "School account" };
  });
  const { payment } = data;
  const number = "RCPT-" + payment.id.toUpperCase();
  const bytes = await generateBillingPdf({
    ...billingDocumentParties(payment.allocations[0]?.invoice.snapshot, data.schoolName), documentKind: "RECEIPT",
    documentNumber: number, issueDate: payment.capturedAt.toISOString().slice(0, 10), currency: payment.currency,
    items: payment.allocations.map((row) => ({ description: "Payment applied to " + row.invoice.invoiceNumber,
      quantity: 1, unitMinor: row.amountMinor, lineMinor: row.amountMinor })),
    subtotalMinor: payment.amountMinor, discountMinor: "0", taxMinor: "0", totalMinor: payment.amountMinor, paidMinor: payment.amountMinor,
    notes: [payment.method, payment.manual?.transactionRef, payment.status === "REFUNDED" ? "Refunded payment" : null].filter(Boolean).join(" · "),
  });
  return { number, bytes };
}

export function schedulePlatformSubscriptionCancellation(actor: VerifiedPlatformActor, input: unknown) {
  return transaction(actor, (tx) => changeRenewalInTransaction(tx, actor, input));
}

export async function changeRenewalInTransaction(tx: Prisma.TransactionClient, actor: VerifiedPlatformActor, input: unknown) {
  const { subscriptionId, cancel, reason } = parse(z.object({
    subscriptionId: z.uuid(), cancel: z.boolean(), reason: z.string().trim().min(5).max(500), confirm: z.literal(true),
  }).strict(), input, "Confirm the subscription renewal decision and provide a reason.");
    await requirePermission(tx, actor, "platform.subscriptions.manage");
    await tx.$queryRaw`SELECT id FROM school_subscriptions WHERE id = ${subscriptionId}::uuid FOR UPDATE`;
    const sub = await tx.schoolSubscription.findUnique({ where: { id: subscriptionId } });
    if (!sub || !["ACTIVE","TRIALING","GRACE_PERIOD","PAST_DUE"].includes(sub.status)) {
      throw new PlatformBillingError("The subscription is unavailable for a renewal change.", 409, "CONFLICT");
    }
    if (sub.cancelAtPeriodEnd === cancel) return { cancelAtPeriodEnd: cancel };
    const end = sub.status === "TRIALING" ? sub.trialEndsAt : sub.currentPeriodEnd;
    if (!end || end <= new Date()) throw new PlatformBillingError("Review the expired period before changing renewal.", 409, "CONFLICT");
    if (cancel && await tx.billingInvoice.count({ where: { subscriptionId, schoolId: sub.schoolId,
      periodStart: { gte: end }, status: { not: "VOID" } } })) {
      throw new PlatformBillingError("Resolve the existing renewal invoice before scheduling cancellation.", 409, "CONFLICT");
    }
    await tx.schoolSubscription.update({ where: { id: subscriptionId }, data: {
      cancelAtPeriodEnd: cancel, cancellationReason: cancel ? reason : null, renewalAt: cancel ? null : end,
    } });
    await tx.subscriptionEvent.create({ data: {
      subscriptionId, schoolId: sub.schoolId, eventType: cancel ? "CANCELLATION_SCHEDULED" : "CANCELLATION_WITHDRAWN",
      fromStatus: sub.status, toStatus: sub.status, metadata: { reason, effectiveAt: end.toISOString() },
    } });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: cancel ? "billing.subscription.cancellation_scheduled" : "billing.subscription.cancellation_withdrawn",
      entityType: "SchoolSubscription", entityId: subscriptionId, metadata: { schoolId: sub.schoolId, reason },
    });
    return { cancelAtPeriodEnd: cancel };
}

export function voidPlatformInvoice(actor: VerifiedPlatformActor, input: unknown) {
  const data = parse(z.object({ invoiceId: z.uuid(), reason: z.string().trim().min(5).max(500), confirm: z.literal(true) }).strict(),
    input, "Confirm the invoice void and enter a reason.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.billing.invoices.void");
    await tx.$queryRaw`SELECT id FROM billing_invoices WHERE id = ${data.invoiceId}::uuid FOR UPDATE`;
    const invoice = await tx.billingInvoice.findUnique({ where: { id: data.invoiceId },
      include: { _count: { select: { allocations: true, refunds: true, creditNotes: true } } } });
    if (!invoice) throw new PlatformBillingError("Invoice not found.", 404, "NOT_FOUND");
    if (invoice.status === "VOID") return { status: "VOID" };
    const pending = await tx.billingPayment.count({ where: {
      schoolId: invoice.schoolId, status: { in: ["CREATED", "AUTHORIZED", "CAPTURED"] },
      metadata: { path: ["invoiceId"], equals: invoice.id },
    } });
    if (!["DRAFT","ISSUED","OVERDUE"].includes(invoice.status) || BigInt(invoice.paidMinor) !== 0n || pending ||
      invoice._count.allocations || invoice._count.refunds || invoice._count.creditNotes) {
      throw new PlatformBillingError("Resolve pending payments and financial allocations before voiding this invoice.", 409, "CONFLICT");
    }
    const coupon = z.object({ couponId: z.uuid() }).passthrough().safeParse(invoice.snapshot);
    if (coupon.success) await tx.$queryRaw`SELECT id FROM coupons WHERE id = ${coupon.data.couponId}::uuid FOR UPDATE`;
    await tx.billingInvoice.update({ where: { id: invoice.id }, data: { status: "VOID" } });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "billing.invoice.voided", entityType: "BillingInvoice", entityId: invoice.id,
      metadata: { invoiceNumber: invoice.invoiceNumber, reason: data.reason },
    });
    return { status: "VOID" };
  });
}

export function previewPlatformPlanChange(actor: VerifiedPlatformActor, input: unknown) {
  const data = parse(z.object({ subscriptionId: z.uuid(), planCode: z.string().trim().toUpperCase().regex(/^[A-Z][A-Z0-9_]{1,39}$/) }).strict(),
    input, "Enter a valid published plan code.");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.subscriptions.manage");
    const [sub, target] = await Promise.all([
      tx.schoolSubscription.findUnique({ where: { id: data.subscriptionId }, include: { planVersion: true } }),
      tx.subscriptionPlan.findUnique({ where: { code: data.planCode }, include: { activeVersion: true } }),
    ]);
    const version = target?.activeVersion;
    if (!sub || !target || !version || target.status !== "ACTIVE" || sub.cancelAtPeriodEnd ||
      !["ACTIVE", "GRACE_PERIOD", "PAST_DUE", "EXPIRED"].includes(sub.status)) {
      throw new PlatformBillingError("Select an eligible subscription and a published replacement plan.", 409, "CONFLICT");
    }
    await tx.$queryRaw`SELECT set_config('app.current_school_id', ${sub.schoolId}, true)`;
    const config = planVersionConfigurationSchema.parse(version.configuration);
    const previous = planVersionConfigurationSchema.parse(sub.planVersion.configuration);
    const cycle = z.enum(billingCycles).parse(sub.billingCycle);
    if (config.pricing.currency !== sub.currency || !config.billingCycles.includes(cycle) || version.effectiveFrom > sub.currentPeriodEnd) {
      throw new PlatformBillingError("The replacement plan must support the same currency and cycle by the renewal date.", 409, "CONFLICT");
    }
    await assertPlatformPlanUsage(tx, sub.schoolId, config);
    const now = new Date();
    const quote = await quotePlatformPlan(tx, sub.schoolId, config, cycle, now);
    const adjustment = now >= sub.currentPeriodStart && now < sub.currentPeriodEnd ? calculateProration({
      currency: sub.currency, currentPriceMinor: BigInt(sub.agreedPriceMinor), replacementPriceMinor: BigInt(quote.price),
      periodStart: sub.currentPeriodStart, periodEndExclusive: sub.currentPeriodEnd, effectiveAt: now,
    }) : null;
    return { currency: sub.currency, renewalDate: sub.currentPeriodEnd, currentMinor: sub.agreedPriceMinor, replacementMinor: quote.price,
      added: config.features.filter((key) => !previous.features.includes(key)),
      removed: previous.features.filter((key) => !config.features.includes(key)),
      immediateAdjustment: adjustment ? { chargeMinor: adjustment.chargeMinor.toString(), creditMinor: adjustment.creditMinor.toString() } : null,
    };
  });
}
