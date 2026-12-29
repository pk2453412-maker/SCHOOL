import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { planVersionConfigurationSchema } from "@arclivo/billing";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import type { Prisma } from "@arclivo/database/client";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import type { Offer, PricingPanel } from "@/features/platform/school-pricing";
import { hasCompanyPermission } from "./company-access";
import { PlatformReportingError } from "./platform-reporting.service";
import { getSchoolSubscription } from "./school-control-operations.service";
import {
  changeRenewalInTransaction,
  createSubscriptionInTransaction,
  PlatformBillingError,
  quotePlatformPlan,
} from "./platform-billing.service";

type Tx = Prisma.TransactionClient;
const amount = z
  .string()
  .regex(/^[1-9]\d{0,18}$/)
  .refine((v) => BigInt(v) <= 9223372036854775807n);
export const pricingChange = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("start"),
      planVersionId: z.uuid(),
      cycle: z.string().max(16),
      trial: z.boolean(),
      trialDays: z.number().int().min(1).max(365).optional(),
      priceMinor: amount.optional(),
      expectedMinor: z.string().regex(/^\d{1,19}$/),
    })
    .strict(),
  z
    .object({
      kind: z.literal("update"),
      subscriptionId: z.uuid(),
      updatedAt: z.iso.datetime(),
      priceMinor: amount.optional(),
      cancel: z.boolean().optional(),
    })
    .strict(),
]);
function fail(message: string): never {
  throw new PlatformReportingError(message, "INVALID_INPUT");
}
function customLimit(value: string | null | undefined) {
  return value == null ? null : Number(value);
}
export async function loadPricing(
  tx: Tx,
  id: string,
  actor: VerifiedPlatformActor,
): Promise<PricingPanel | undefined> {
  if (!(await hasCompanyPermission(tx, actor, "platform.subscriptions.view"))) return;
  const manage = await hasCompanyPermission(tx, actor, "platform.subscriptions.manage");
  const [row] = await tx.$queryRaw<
    { demo: boolean }[]
  >`SELECT demo_expires_at IS NOT NULL AS demo FROM company_school_management WHERE school_id=${id}::uuid`;
  const demo = !!row?.demo;
  const canNegotiate =
    manage && !demo && (await hasCompanyPermission(tx, actor, "platform.billing.plans.publish"));
  const sub = await getSchoolSubscription(tx, id);
  const now = new Date();
  const offers: Offer[] = [];
  const endedTrial = sub?.status === "TRIALING" && !!sub.trialEndsAt && sub.trialEndsAt <= now;
  if (manage && (!sub || endedTrial || ["CANCELLED", "EXPIRED"].includes(sub.status))) {
    const plans = await tx.subscriptionPlan.findMany({
      where: { status: "ACTIVE", activeVersion: { effectiveFrom: { lte: now } } },
      include: { activeVersion: true },
      orderBy: [{ displayOrder: "asc" }, { code: "asc" }],
    });
    for (const plan of plans) {
      const version = plan.activeVersion;
      const parsed = planVersionConfigurationSchema.safeParse(version?.configuration);
      if (!version || !parsed.success) continue;
      const config = parsed.data;
      const cycles: Offer["cycles"] = [];
      for (const key of config.billingCycles) {
        try {
          cycles.push({ key, minor: (await quotePlatformPlan(tx, id, config, key, now)).price });
        } catch (error) {
          if (!(error instanceof PlatformBillingError)) throw error;
        }
      }
      if (cycles.length)
        offers.push({
          id: version.id,
          name: config.name,
          currency: config.pricing.currency,
          model: config.pricing.model,
          features: config.features,
          cycles,
          trialDays: config.trialDays,
          storageBytes: config.limits.storageBytes,
          customRoleLimit: customLimit(config.limits.customRoles),
        });
    }
  }
  if (!sub) return { current: null, offers, demo, canNegotiate };
  const config = planVersionConfigurationSchema.safeParse(sub.planVersion.configuration).data;
  const end = sub.status === "TRIALING" && sub.trialEndsAt ? sub.trialEndsAt : sub.currentPeriodEnd;
  const invoices = await tx.billingInvoice.findMany({
    where: {
      schoolId: id,
      subscriptionId: sub.id,
      status: { not: "VOID" },
      periodStart: { gte: sub.currentPeriodStart },
    },
    select: { periodStart: true },
  });
  const nextOnly = invoices.length > 0;
  const future = invoices.some((i) => i.periodStart && i.periodStart >= sub.currentPeriodEnd);
  const editable = ["ACTIVE", "TRIALING", "PENDING_PAYMENT", "PAST_DUE", "GRACE_PERIOD"].includes(
    sub.status,
  );
  const canEditPrice =
    canNegotiate &&
    !endedTrial &&
    editable &&
    !future &&
    !!config &&
    !(nextOnly && ["TRIALING", "PENDING_PAYMENT"].includes(sub.status));
  return {
    offers,
    canNegotiate,
    demo,
    current: {
      id: sub.id,
      updatedAt: sub.updatedAt.toISOString(),
      status: endedTrial ? "EXPIRED" : sub.status,
      name: config?.name ?? sub.planVersion.plan.code,
      currency: sub.currency,
      cycle: sub.billingCycle,
      minor: sub.agreedPriceMinor,
      custom: !!(sub.snapshot as { pricingAgreement?: unknown } | null)?.pricingAgreement,
      end: end.toISOString(),
      cancel: sub.cancelAtPeriodEnd,
      canSchedule: manage && editable && sub.status !== "PENDING_PAYMENT" && end > now && !future,
      canEditPrice,
      nextOnly,
      pendingFeatures: sub.status === "PENDING_PAYMENT" ? (config?.features ?? []) : [],
      customRoleLimit: customLimit(config?.limits.customRoles),
    },
  };
}

export async function applyPricing(
  tx: Tx,
  id: string,
  actor: VerifiedPlatformActor,
  input: z.infer<typeof pricingChange>,
  reason: string,
) {
  if (!(await hasCompanyPermission(tx, actor, "platform.subscriptions.manage")))
    throw new PlatformReportingError("Subscription management access is required.", "FORBIDDEN");
  try {
    await tx.$queryRaw`SELECT id FROM school_subscriptions WHERE school_id=${id}::uuid ORDER BY id FOR UPDATE`;
    const panel = await loadPricing(tx, id, actor);
    if (!panel) throw new PlatformReportingError("Subscription access is required.", "FORBIDDEN");
    if (input.kind === "start") {
      const offer = panel.offers.find((o) => o.id === input.planVersionId);
      if (
        !offer ||
        !offer.cycles.some((c) => c.key === input.cycle && c.minor === input.expectedMinor)
      )
        return fail("The plan or calculated price changed. Reload the school.");
      if (input.priceMinor && !panel.canNegotiate) return fail("Custom pricing is unavailable.");
      if (input.trial !== !!input.trialDays) return fail("Check the trial duration.");
      const created = await createSubscriptionInTransaction(tx, actor, {
        schoolId: id,
        planVersionId: offer.id,
        billingCycle: input.cycle,
        startTrial: input.trial,
        trialDays: input.trialDays,
        negotiatedPriceMinor: input.priceMinor,
        reason,
      });
      if (created.agreedPriceMinor !== (input.priceMinor ?? input.expectedMinor))
        return fail("The quote changed. Reload the school.");
      return;
    }
    const current = panel.current;
    if (!current || current.id !== input.subscriptionId || current.updatedAt !== input.updatedAt)
      return fail("The subscription changed. Reload the school.");
    if (!input.priceMinor && input.cancel === undefined)
      return fail("No pricing or renewal change selected.");
    if (input.priceMinor) {
      if (!current.canEditPrice)
        return fail("Check pricing permissions and existing invoices before changing the rate.");
      const sub = await tx.schoolSubscription.findFirstOrThrow({
        where: { schoolId: id, id: current.id },
      });
      const snapshot = z.record(z.string(), z.unknown()).parse(sub.snapshot);
      const price = input.priceMinor;
      const next = {
        ...snapshot,
        priceMinor: price,
        pricingModel: "NEGOTIATED_FIXED",
        pricingAgreement: {
          model: "NEGOTIATED_FIXED",
          priceMinor: price,
          planVersionId: sub.planVersionId,
          recordedBy: actor.userId,
        },
      };
      await tx.schoolSubscription.update({
        where: { id: sub.id },
        data: { agreedPriceMinor: price, snapshot: next as Prisma.InputJsonObject },
      });
      const metadata = {
        previousMinor: sub.agreedPriceMinor,
        priceMinor: price,
        currency: sub.currency,
        cycle: sub.billingCycle,
        nextOnly: current.nextOnly,
        reason,
      };
      await tx.subscriptionEvent.create({
        data: {
          id: randomUUID(),
          schoolId: id,
          subscriptionId: sub.id,
          eventType: "PRICE_AGREED",
          fromStatus: sub.status,
          toStatus: sub.status,
          metadata,
        },
      });
      await writePlatformAuditEvent(
        tx,
        { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! },
        {
          action: "school.subscription.price_agreed",
          entityType: "SchoolSubscription",
          entityId: sub.id,
          metadata: { schoolId: id, ...metadata },
        },
      );
    }
    if (input.cancel !== undefined) {
      if (!current.canSchedule) return fail("This subscription cannot change renewal now.");
      await changeRenewalInTransaction(tx, actor, {
        subscriptionId: current.id,
        cancel: input.cancel,
        reason,
        confirm: true,
      });
    }
  } catch (error) {
    if (error instanceof PlatformBillingError)
      throw new PlatformReportingError(
        error.message,
        error.status === 403 ? "FORBIDDEN" : "INVALID_INPUT",
      );
    throw error;
  }
}
