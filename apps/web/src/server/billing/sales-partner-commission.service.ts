import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@arclivo/database/client";
import { calculateCollectedCommission, calculateRefundCommissionAdjustment, roundRatioHalfUp } from "@arclivo/billing";
import { z } from "zod";
import { getPartnerLedgerBalances, getPartnerSchoolLedgerBalances, postPartnerFinancialLedgerTransaction, releaseMaturedPartnerCommissions } from "./partner-financial-ledger.service";

export async function recordSalesPartnerCollection(tx: Prisma.TransactionClient, input: {
  schoolId: string;
  subscriptionId: string | null;
  invoiceId: string;
  paymentId: string;
  currency: string;
  totalMinor: string;
  subtotalMinor: string;
  discountMinor: string;
  paidBeforeMinor: bigint;
  collectedNowMinor: bigint;
  confirmedAt?: Date;
  snapshot: unknown;
}) {
  if (!input.subscriptionId || input.collectedNowMinor <= 0n) return null;
  await tx.$queryRaw`SELECT 1 AS acquired FROM pg_advisory_xact_lock(hashtextextended(${`partner-commission-invoice:${input.invoiceId}`}, 0))`;
  const snapshot = z.object({
    purpose: z.enum(["SUBSCRIPTION", "RENEWAL"]),
    agreedPriceMinor: z.string().regex(/^(0|[1-9][0-9]{0,18})$/),
  }).passthrough().safeParse(input.snapshot);
  if (!snapshot.success) return null;
  const [context] = await tx.$queryRaw<Array<{
    partner_user_id: string;
    first_rate_bps: number;
    renewal_rate_bps: number;
    holding_days: number;
    policy_version: number;
  }>>`SELECT * FROM public.billing_commission_context(${input.schoolId}::uuid)`;
  if (!context) return null;

  const invoiceTotalMinor = BigInt(input.totalMinor);
  const subtotalMinor = BigInt(input.subtotalMinor);
  const discountMinor = BigInt(input.discountMinor);
  const grossPlanMinor = BigInt(snapshot.data.agreedPriceMinor);
  if (invoiceTotalMinor <= 0n || subtotalMinor <= 0n || grossPlanMinor > subtotalMinor || discountMinor > subtotalMinor) {
    return null;
  }
  const eligibleInvoiceMinor = roundRatioHalfUp(grossPlanMinor * (subtotalMinor - discountMinor), subtotalMinor);
  const [previous] = await tx.$queryRaw<Array<{
    eligible_minor: string; commission_minor: string; rate_basis_points: number | null; policy_version: number | null; holding_days: number | null;
  }>>`
    SELECT COALESCE(sum(e.eligible_basis_minor::numeric), 0)::text AS eligible_minor,
      COALESCE(sum(e.commission_minor::numeric), 0)::text AS commission_minor,
      (array_agg(e.rate_basis_points ORDER BY e.created_at, e.id))[1] AS rate_basis_points,
      (array_agg(e.policy_version ORDER BY e.created_at, e.id))[1] AS policy_version,
      (array_agg(v.holding_days ORDER BY e.created_at, e.id))[1] AS holding_days
    FROM sales_partner_commission_events e
    LEFT JOIN sales_partner_commission_policy_versions v ON v.version = e.policy_version
    WHERE e.school_id = ${input.schoolId}::uuid AND e.invoice_id = ${input.invoiceId}::uuid
      AND e.kind IN ('FIRST_COLLECTION','RENEWAL_COLLECTION')
  `;
  const rateBasisPoints = previous?.rate_basis_points ??
    (snapshot.data.purpose === "RENEWAL" ? context.renewal_rate_bps : context.first_rate_bps);
  const policyVersion = previous?.policy_version ?? context.policy_version;
  const event = calculateCollectedCommission({
    eligibleInvoiceMinor,
    invoiceTotalMinor,
    collectedBeforeMinor: input.paidBeforeMinor,
    collectedNowMinor: input.collectedNowMinor,
    eligiblePreviouslyRecordedMinor: BigInt(previous?.eligible_minor ?? "0"),
    commissionPreviouslyRecordedMinor: BigInt(previous?.commission_minor ?? "0"),
    rateBasisPoints,
  });
  if (event.eligibleBasisMinor <= 0n) return null;
  const now = input.confirmedAt ?? new Date();
  const holdingDays = previous?.holding_days ?? context.holding_days;
  const holdUntil = new Date(now.getTime() + holdingDays * 86_400_000);
  const eventReference = `collection:${input.paymentId}:${input.invoiceId}`;
  const [recorded] = await tx.$queryRaw<Array<{ id: string }>>`
    INSERT INTO sales_partner_commission_events
      (id, event_reference, source_reference, school_id, partner_user_id, subscription_id,
       invoice_id, payment_id, kind, currency, collected_amount_minor, eligible_basis_minor,
       commission_minor, rate_basis_points, policy_version, status, hold_until, metadata)
    VALUES (${randomUUID()}::uuid, ${eventReference}, ${input.paymentId}, ${input.schoolId}::uuid,
      ${context.partner_user_id}::uuid, ${input.subscriptionId}::uuid, ${input.invoiceId}::uuid,
      ${input.paymentId}::uuid, ${snapshot.data.purpose === "RENEWAL" ? "RENEWAL_COLLECTION" : "FIRST_COLLECTION"},
      ${input.currency}, ${input.collectedNowMinor.toString()}, ${event.eligibleBasisMinor.toString()},
      ${event.commissionMinor.toString()}, ${rateBasisPoints}, ${policyVersion},
      ${"PENDING_HOLD"}, ${holdUntil},
      ${JSON.stringify({ invoicePurpose: snapshot.data.purpose })}::jsonb)
    ON CONFLICT (event_reference) DO NOTHING RETURNING id
  `;
  const [commissionEvent] = recorded ? [recorded] : await tx.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM sales_partner_commission_events WHERE event_reference = ${eventReference}`;
  if (!commissionEvent) throw new Error("The idempotent commission event could not be recovered");
  if (event.commissionMinor > 0n) {
    const balances = await getPartnerLedgerBalances(tx, context.partner_user_id);
    const recoverableMinor = -(balances.get("PARTNER_RECOVERABLE") ?? 0n);
    const recoverableOffsetMinor = recoverableMinor > 0n
      ? (recoverableMinor < event.commissionMinor ? recoverableMinor : event.commissionMinor) : 0n;
    await postPartnerFinancialLedgerTransaction(tx, {
      idempotencyKey: `commission-earned:${eventReference}`,
      transactionType: "COMMISSION_EARNED",
      partnerUserId: context.partner_user_id,
      schoolId: input.schoolId,
      commissionEventId: commissionEvent.id,
      sourceReference: input.paymentId,
      currency: input.currency,
      metadata: { invoicePurpose: snapshot.data.purpose, policyVersion, rateBasisPoints, holdingDays },
      entries: [
        { accountCode: "COMMISSION_EXPENSE", schoolId: input.schoolId, debitMinor: event.commissionMinor },
        { accountCode: "PARTNER_PENDING", partnerUserId: context.partner_user_id, schoolId: input.schoolId, creditMinor: event.commissionMinor },
        ...(recoverableOffsetMinor > 0n ? [
          { accountCode: "PARTNER_PENDING", partnerUserId: context.partner_user_id, schoolId: input.schoolId, debitMinor: recoverableOffsetMinor },
          { accountCode: "PARTNER_RECOVERABLE", partnerUserId: context.partner_user_id, schoolId: input.schoolId, creditMinor: recoverableOffsetMinor },
        ] : []),
      ],
    });
  }
  if (holdingDays === 0) await releaseMaturedPartnerCommissions(tx, context.partner_user_id);
  return { ...event, holdUntil, rateBasisPoints, kind: snapshot.data.purpose };
}

export async function recordSalesPartnerRefundAdjustment(tx: Prisma.TransactionClient, input: {
  refundId: string;
  schoolId: string;
  invoiceId: string;
  paymentId: string;
  refundAmountMinor: string;
  currency: string;
}) {
  await tx.$queryRaw`SELECT 1 AS acquired FROM pg_advisory_xact_lock(hashtextextended(${`partner-commission-invoice:${input.invoiceId}`}, 0))`;
  const [original] = await tx.$queryRaw<Array<{
    partner_user_id: string;
    subscription_id: string;
    collected_amount_minor: string;
    eligible_basis_minor: string;
    rate_basis_points: number;
    policy_version: number;
    id: string;
  }>>`SELECT partner_user_id, subscription_id, collected_amount_minor, eligible_basis_minor, rate_basis_points
    , policy_version, id
    FROM sales_partner_commission_events
    WHERE school_id = ${input.schoolId}::uuid AND invoice_id = ${input.invoiceId}::uuid
      AND payment_id = ${input.paymentId}::uuid AND kind IN ('FIRST_COLLECTION','RENEWAL_COLLECTION')
    ORDER BY created_at LIMIT 1`;
  if (!original) return null;
  const [previous] = await tx.$queryRaw<Array<{ refunded_minor: string; commission_adjustment_minor: string }>>`
    SELECT COALESCE(sum(collected_amount_minor::numeric), 0)::text AS refunded_minor,
      COALESCE(sum(commission_minor::numeric), 0)::text AS commission_adjustment_minor
    FROM sales_partner_commission_events
    WHERE school_id = ${input.schoolId}::uuid AND invoice_id = ${input.invoiceId}::uuid
      AND payment_id = ${input.paymentId}::uuid AND kind = 'REFUND_ADJUSTMENT'
  `;
  const adjustment = calculateRefundCommissionAdjustment({
    eligibleInvoiceMinor: BigInt(original.eligible_basis_minor),
    invoiceTotalMinor: BigInt(original.collected_amount_minor),
    refundedBeforeMinor: BigInt(previous?.refunded_minor ?? "0"),
    refundNowMinor: BigInt(input.refundAmountMinor),
    commissionAdjustmentPreviouslyMinor: BigInt(previous?.commission_adjustment_minor ?? "0"),
    rateBasisPoints: original.rate_basis_points,
  });
  const eventReference = `refund:${input.refundId}:${input.invoiceId}`;
  const [recorded] = await tx.$queryRaw<Array<{ id: string }>>`
    INSERT INTO sales_partner_commission_events
      (id, event_reference, source_reference, school_id, partner_user_id, subscription_id,
       invoice_id, payment_id, kind, currency, collected_amount_minor, eligible_basis_minor,
       commission_minor, rate_basis_points, policy_version, status, hold_until, metadata)
    VALUES (${randomUUID()}::uuid, ${eventReference}, ${input.refundId}, ${input.schoolId}::uuid,
      ${original.partner_user_id}::uuid, ${original.subscription_id}::uuid, ${input.invoiceId}::uuid,
      ${input.paymentId}::uuid, 'REFUND_ADJUSTMENT', ${input.currency}, ${input.refundAmountMinor},
      ${adjustment.eligibleBasisMinor.toString()}, ${adjustment.commissionAdjustmentMinor.toString()},
      ${original.rate_basis_points}, ${original.policy_version}, 'ADJUSTMENT', CURRENT_TIMESTAMP,
      ${JSON.stringify({ refundId: input.refundId })}::jsonb)
    ON CONFLICT (event_reference) DO NOTHING RETURNING id
  `;
  const [refundEvent] = recorded ? [recorded] : await tx.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM sales_partner_commission_events WHERE event_reference = ${eventReference}`;
  if (!refundEvent) throw new Error("The idempotent commission adjustment could not be recovered");
  if (adjustment.commissionAdjustmentMinor > 0n) {
    const balances = await getPartnerSchoolLedgerBalances(tx, original.partner_user_id, input.schoolId);
    const pending = balances.get("PARTNER_PENDING") ?? 0n;
    const available = balances.get("PARTNER_AVAILABLE") ?? 0n;
    const pendingReverse = pending > 0n ? (pending < adjustment.commissionAdjustmentMinor ? pending : adjustment.commissionAdjustmentMinor) : 0n;
    const remainingAfterPending = adjustment.commissionAdjustmentMinor - pendingReverse;
    const availableReverse = available > 0n ? (available < remainingAfterPending ? available : remainingAfterPending) : 0n;
    const recoverable = remainingAfterPending - availableReverse;
    const entries = [
      ...(pendingReverse > 0n ? [
        { accountCode: "PARTNER_PENDING", partnerUserId: original.partner_user_id, schoolId: input.schoolId, debitMinor: pendingReverse },
        { accountCode: "COMMISSION_EXPENSE", schoolId: input.schoolId, creditMinor: pendingReverse },
      ] : []),
      ...(availableReverse > 0n ? [
        { accountCode: "PARTNER_AVAILABLE", partnerUserId: original.partner_user_id, schoolId: input.schoolId, debitMinor: availableReverse },
        { accountCode: "COMMISSION_EXPENSE", schoolId: input.schoolId, creditMinor: availableReverse },
      ] : []),
      ...(recoverable > 0n ? [
        { accountCode: "PARTNER_RECOVERABLE", partnerUserId: original.partner_user_id, schoolId: input.schoolId, debitMinor: recoverable },
        { accountCode: "COMMISSION_EXPENSE", schoolId: input.schoolId, creditMinor: recoverable },
      ] : []),
    ];
    await postPartnerFinancialLedgerTransaction(tx, {
      idempotencyKey: `commission-refund:${eventReference}`,
      transactionType: "COMMISSION_REVERSAL",
      partnerUserId: original.partner_user_id,
      schoolId: input.schoolId,
      sourceReference: input.refundId,
      currency: input.currency,
      commissionEventId: refundEvent.id,
      metadata: { refundId: input.refundId, originalCommissionEventId: original.id, policyVersion: original.policy_version },
      entries,
    });
  }
  return adjustment;
}
