import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { generateFinancialStatementPdf } from "@arclivo/billing";
import { encryptSensitiveFinancialField, decryptSensitiveFinancialField } from "@arclivo/finance/policies";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import type { Prisma } from "@arclivo/database/client";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { z } from "zod";
import { hasPlatformPermission, platformTx } from "@/server/marketing/sales-crm.service";
import { getPartnerLedgerBalances, postPartnerFinancialLedgerTransaction, releaseMaturedPartnerCommissions } from "./partner-financial-ledger.service";
import { configuredPartnerPayoutProvider } from "./partner-payout-provider";

export class PartnerFinancialError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = "PartnerFinancialError";
  }
}

const minorPattern = /^(0|[1-9][0-9]{0,18})$/;
const paymentMethodInput = z.discriminatedUnion("methodType", [
  z.object({ methodType: z.literal("UPI"), beneficiaryName: z.string().trim().min(2).max(160), upiId: z.string().trim().min(3).max(256) }).strict(),
  z.object({ methodType: z.literal("BANK"), beneficiaryName: z.string().trim().min(2).max(160), bankName: z.string().trim().min(2).max(120), accountNumber: z.string().regex(/^\d{8,18}$/), confirmAccountNumber: z.string().regex(/^\d{8,18}$/), ifsc: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/) }).strict(),
]);

async function requirePartner(tx: Prisma.TransactionClient, actor: VerifiedPlatformActor, requireActive = false) {
  if (!await hasPlatformPermission(tx, actor, "platform.sales.leads.view")) {
    throw new PartnerFinancialError("Sales Partner financial access is forbidden.", 403, "FORBIDDEN");
  }
  const [schema] = await tx.$queryRaw<Array<{ ready: boolean }>>`
    SELECT to_regclass('public.sales_partner_profiles') IS NOT NULL
      AND to_regclass('public.financial_ledger_accounts') IS NOT NULL AS ready`;
  if (!schema?.ready) throw new PartnerFinancialError(
    "Partner finance needs a database update. Please contact your administrator.", 503, "SALES_SCHEMA_UNAVAILABLE"
  );
  const [profile] = await tx.$queryRaw<Array<{ status: string }>>`
    SELECT status FROM sales_partner_profiles WHERE user_id = ${actor.userId}::uuid`;
  if (!profile) throw new PartnerFinancialError("Sales Partner profile not found.", 404, "NOT_FOUND");
  if (requireActive && profile.status !== "ACTIVE") {
    throw new PartnerFinancialError("An active Sales Partner account is required to withdraw funds.", 403, "PARTNER_INACTIVE");
  }
  return profile;
}

async function requireAdmin(tx: Prisma.TransactionClient, actor: VerifiedPlatformActor) {
  if (!await hasPlatformPermission(tx, actor, "platform.billing.manage")) {
    throw new PartnerFinancialError("Partner payout administration is forbidden.", 403, "FORBIDDEN");
  }
}

async function getPartnerAttributedSchools(tx: Prisma.TransactionClient) {
  const pageSize = 50;
  const firstPage = await tx.$queryRaw<Array<{
    school_id: string; school_name: string; school_code: string; lifecycle: string; plan_name: string | null;
    subscription_status: string | null; attributed_at: Date; renewal_at: Date | null; total_count: bigint;
  }>>`SELECT school_id, school_name, school_code, lifecycle, plan_name, subscription_status, attributed_at, renewal_at, total_count
    FROM public.sales_partner_my_schools(NULL, NULL, 0, ${pageSize}::int)`;
  const total = Number(firstPage[0]?.total_count ?? 0n);
  const pages = [firstPage];
  for (let offset = pageSize; offset < total; offset += pageSize) {
    pages.push(await tx.$queryRaw<Array<{
      school_id: string; school_name: string; school_code: string; lifecycle: string; plan_name: string | null;
      subscription_status: string | null; attributed_at: Date; renewal_at: Date | null; total_count: bigint;
    }>>`SELECT school_id, school_name, school_code, lifecycle, plan_name, subscription_status, attributed_at, renewal_at, total_count
      FROM public.sales_partner_my_schools(NULL, NULL, ${offset}::int, ${pageSize}::int)`);
  }
  return pages.flat();
}

function assertMinor(value: string) {
  if (!minorPattern.test(value) || BigInt(value) > 9_223_372_036_854_775_807n) {
    throw new PartnerFinancialError("Enter a valid amount in paise.", 400, "INVALID_AMOUNT");
  }
}

function withdrawalReference() {
  return `ARC-WD-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

function publicPaymentMethod(row: {
  id: string; method_type: string; beneficiary_name: string; upi_id_encrypted: string | null;
  bank_name: string | null; account_last4: string | null; ifsc: string | null;
  verification_status: string; is_default: boolean; verification_note: string | null; created_at: Date;
}) {
  let maskedDestination: string | null = null;
  if (row.method_type === "UPI" && row.upi_id_encrypted) {
    try {
      const upi = decryptSensitiveFinancialField(row.upi_id_encrypted);
      const [name, handle] = upi.split("@");
      maskedDestination = `${name?.slice(0, 2) ?? "••"}${"•".repeat(Math.max(2, (name?.length ?? 2) - 2))}@${handle ?? "•••"}`;
    } catch { maskedDestination = "Protected UPI destination"; }
  } else if (row.method_type === "BANK") {
    maskedDestination = `•••• ${row.account_last4 ?? "••••"} · ${row.ifsc ?? ""}`;
  }
  return {
    id: row.id, methodType: row.method_type, beneficiaryName: row.beneficiary_name,
    bankName: row.bank_name, ifsc: row.ifsc, maskedDestination,
    verificationStatus: row.verification_status, isDefault: row.is_default,
    verificationNote: row.verification_note, createdAt: row.created_at,
  };
}

export async function getPartnerWallet(actor: VerifiedPlatformActor) {
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    await releaseMaturedPartnerCommissions(tx, actor.userId);
    const [balances, policy, earnings, withdrawals, methods, recent, upcoming] = await Promise.all([
      getPartnerLedgerBalances(tx, actor.userId),
      tx.$queryRaw<Array<{ active: boolean; minimum_withdrawal_minor: string; maximum_withdrawal_minor: string | null; payout_day_of_month: number; effective_at: Date; first_collection_rate_bps: number; renewal_collection_rate_bps: number }>>`
        SELECT active, minimum_withdrawal_minor, maximum_withdrawal_minor, payout_day_of_month, effective_at,
          first_collection_rate_bps, renewal_collection_rate_bps
        FROM sales_partner_commission_policy_versions
        WHERE effective_at <= CURRENT_DATE ORDER BY effective_at DESC, version DESC LIMIT 1`,
      tx.$queryRaw<Array<{ lifetime_net_minor: string; month_minor: string; previous_month_minor: string; renewal_minor: string; bonus_minor: string; schools: string }>>`
        SELECT
          (COALESCE(sum(CASE WHEN kind IN ('FIRST_COLLECTION','RENEWAL_COLLECTION') THEN commission_minor::numeric
            WHEN kind = 'REFUND_ADJUSTMENT' THEN -commission_minor::numeric ELSE 0 END), 0)
            + COALESCE((SELECT sum(amount_minor::numeric) FROM partner_bonus_grants WHERE partner_user_id = ${actor.userId}::uuid), 0)
            + COALESCE((SELECT sum(entry.credit_minor::numeric - entry.debit_minor::numeric)
              FROM financial_ledger_transactions adjustment JOIN financial_ledger_entries entry ON entry.transaction_id = adjustment.id
              JOIN financial_ledger_accounts account ON account.id = entry.account_id
              WHERE adjustment.partner_user_id = ${actor.userId}::uuid AND adjustment.transaction_type IN ('MANUAL_CREDIT','MANUAL_DEBIT')
                AND account.account_code = 'PARTNER_AVAILABLE'), 0))::text AS lifetime_net_minor,
          (COALESCE(sum(CASE WHEN created_at >= date_trunc('month', CURRENT_TIMESTAMP)
            THEN CASE WHEN kind = 'REFUND_ADJUSTMENT' THEN -commission_minor::numeric ELSE commission_minor::numeric END ELSE 0 END), 0)
            + COALESCE((SELECT sum(amount_minor::numeric) FROM partner_bonus_grants WHERE partner_user_id = ${actor.userId}::uuid
              AND created_at >= date_trunc('month', CURRENT_TIMESTAMP)), 0)
            + COALESCE((SELECT sum(entry.credit_minor::numeric - entry.debit_minor::numeric)
              FROM financial_ledger_transactions adjustment JOIN financial_ledger_entries entry ON entry.transaction_id = adjustment.id
              JOIN financial_ledger_accounts account ON account.id = entry.account_id
              WHERE adjustment.partner_user_id = ${actor.userId}::uuid AND adjustment.transaction_type IN ('MANUAL_CREDIT','MANUAL_DEBIT')
                AND account.account_code = 'PARTNER_AVAILABLE' AND adjustment.created_at >= date_trunc('month', CURRENT_TIMESTAMP)), 0))::text AS month_minor,
          (COALESCE(sum(CASE WHEN created_at >= date_trunc('month', CURRENT_TIMESTAMP) - interval '1 month'
            AND created_at < date_trunc('month', CURRENT_TIMESTAMP)
            THEN CASE WHEN kind = 'REFUND_ADJUSTMENT' THEN -commission_minor::numeric ELSE commission_minor::numeric END ELSE 0 END), 0)
            + COALESCE((SELECT sum(amount_minor::numeric) FROM partner_bonus_grants WHERE partner_user_id = ${actor.userId}::uuid
              AND created_at >= date_trunc('month', CURRENT_TIMESTAMP) - interval '1 month'
              AND created_at < date_trunc('month', CURRENT_TIMESTAMP)), 0)
            + COALESCE((SELECT sum(entry.credit_minor::numeric - entry.debit_minor::numeric)
              FROM financial_ledger_transactions adjustment JOIN financial_ledger_entries entry ON entry.transaction_id = adjustment.id
              JOIN financial_ledger_accounts account ON account.id = entry.account_id
              WHERE adjustment.partner_user_id = ${actor.userId}::uuid AND adjustment.transaction_type IN ('MANUAL_CREDIT','MANUAL_DEBIT')
                AND account.account_code = 'PARTNER_AVAILABLE'
                AND adjustment.created_at >= date_trunc('month', CURRENT_TIMESTAMP) - interval '1 month'
                AND adjustment.created_at < date_trunc('month', CURRENT_TIMESTAMP)), 0))::text AS previous_month_minor,
          COALESCE(sum(CASE
            WHEN kind = 'RENEWAL_COLLECTION' THEN commission_minor::numeric
            WHEN kind = 'REFUND_ADJUSTMENT' AND EXISTS (
              SELECT 1 FROM sales_partner_commission_events original
              WHERE original.school_id = event.school_id AND original.invoice_id = event.invoice_id
                AND original.payment_id = event.payment_id AND original.kind = 'RENEWAL_COLLECTION'
            ) THEN -commission_minor::numeric
            ELSE 0 END), 0)::text AS renewal_minor,
          COALESCE((SELECT sum(amount_minor::numeric) FROM partner_bonus_grants WHERE partner_user_id = ${actor.userId}::uuid), 0)::text AS bonus_minor,
          count(DISTINCT school_id) FILTER (WHERE kind IN ('FIRST_COLLECTION','RENEWAL_COLLECTION'))::text AS schools
        FROM sales_partner_commission_events event
        WHERE event.partner_user_id = ${actor.userId}::uuid
          AND EXISTS (SELECT 1 FROM financial_ledger_transactions ledger_tx
            WHERE ledger_tx.commission_event_id = event.id
              AND ledger_tx.transaction_type IN ('COMMISSION_EARNED','COMMISSION_REVERSAL'))`,
      tx.$queryRaw<Array<{ paid_minor: string; requested_count: string }>>`
        SELECT COALESCE(sum(amount_minor::numeric) FILTER (WHERE status = 'PAID'), 0)::text AS paid_minor,
          count(*) FILTER (WHERE status IN ('REQUESTED','UNDER_REVIEW','APPROVED','PROCESSING','RECONCILIATION_REQUIRED'))::text AS requested_count
        FROM partner_withdrawal_requests WHERE partner_user_id = ${actor.userId}::uuid`,
      tx.$queryRaw<Array<{ id: string; method_type: string; beneficiary_name: string; upi_id_encrypted: string | null; bank_name: string | null; account_last4: string | null; ifsc: string | null; verification_status: string; is_default: boolean; verification_note: string | null; created_at: Date }>>`
        SELECT id, method_type, beneficiary_name, upi_id_encrypted, bank_name, account_last4, ifsc,
          verification_status, is_default, verification_note, created_at
        FROM partner_payment_methods WHERE partner_user_id = ${actor.userId}::uuid ORDER BY is_default DESC, created_at DESC`,
      tx.$queryRaw<Array<{ id: string; transaction_reference: string; transaction_type: string; source_reference: string | null; school_name: string | null; amount_minor: string; created_at: Date }>>`
        SELECT t.id, t.transaction_reference, t.transaction_type, t.source_reference, s.name AS school_name,
          CASE WHEN t.transaction_type = 'COMMISSION_EARNED' THEN COALESCE(commission.commission_minor, '0')
            WHEN t.transaction_type = 'COMMISSION_REVERSAL' THEN COALESCE(refund.commission_minor, '0')
            ELSE GREATEST(COALESCE(sum(e.debit_minor::numeric), 0), COALESCE(sum(e.credit_minor::numeric), 0))::text END AS amount_minor,
          t.created_at
        FROM financial_ledger_transactions t JOIN financial_ledger_entries e ON e.transaction_id = t.id
        LEFT JOIN schools s ON s.id = t.school_id
        LEFT JOIN sales_partner_commission_events commission ON commission.id = t.commission_event_id
        LEFT JOIN LATERAL (SELECT max(event.commission_minor::numeric)::text AS commission_minor
          FROM sales_partner_commission_events event WHERE event.kind = 'REFUND_ADJUSTMENT'
            AND event.source_reference = t.source_reference AND event.partner_user_id = ${actor.userId}::uuid) refund ON true
        WHERE t.partner_user_id = ${actor.userId}::uuid
        GROUP BY t.id, t.transaction_reference, t.transaction_type, t.source_reference, s.name, commission.commission_minor, refund.commission_minor
        ORDER BY t.created_at DESC LIMIT 12`,
      tx.$queryRaw<Array<{ id: string; school_name: string; hold_until: Date; commission_minor: string; kind: string }>>`
        SELECT e.id, s.name AS school_name, e.hold_until, e.commission_minor, e.kind
        FROM sales_partner_commission_events e JOIN schools s ON s.id = e.school_id
        WHERE e.partner_user_id = ${actor.userId}::uuid AND e.status = 'PENDING_HOLD'
          AND e.kind IN ('FIRST_COLLECTION','RENEWAL_COLLECTION')
          AND e.hold_until > CURRENT_TIMESTAMP
          AND EXISTS (SELECT 1 FROM financial_ledger_transactions earned
            WHERE earned.commission_event_id = e.id AND earned.transaction_type = 'COMMISSION_EARNED')
        ORDER BY e.hold_until, e.id LIMIT 6`,
    ]);
    const balance = (code: string) => (balances.get(code) ?? 0n).toString();
    const summary = earnings[0];
    const policyRow = policy[0];
    return {
      currency: "INR",
      balances: {
        pendingMinor: balance("PARTNER_PENDING"), availableMinor: balance("PARTNER_AVAILABLE"),
        reservedMinor: balance("PARTNER_RESERVED"), recoverableMinor: (balances.get("PARTNER_RECOVERABLE") ?? 0n).toString(),
        lifetimeNetMinor: summary?.lifetime_net_minor ?? "0", totalWithdrawnMinor: withdrawals[0]?.paid_minor ?? "0",
      },
      performance: {
        thisMonthMinor: summary?.month_minor ?? "0", lastMonthMinor: summary?.previous_month_minor ?? "0",
        renewalMinor: summary?.renewal_minor ?? "0", bonusMinor: summary?.bonus_minor ?? "0", payingSchools: summary?.schools ?? "0",
        openWithdrawalCount: withdrawals[0]?.requested_count ?? "0",
      },
      policy: policyRow ? {
        active: policyRow.active && policyRow.effective_at <= new Date(),
        minimumWithdrawalMinor: policyRow.minimum_withdrawal_minor,
        maximumWithdrawalMinor: policyRow.maximum_withdrawal_minor,
        payoutDayOfMonth: policyRow.payout_day_of_month,
        firstCollectionRateBasisPoints: policyRow.first_collection_rate_bps,
        renewalCollectionRateBasisPoints: policyRow.renewal_collection_rate_bps,
      } : { active: false, minimumWithdrawalMinor: "50000", maximumWithdrawalMinor: null, payoutDayOfMonth: 7, firstCollectionRateBasisPoints: 2000, renewalCollectionRateBasisPoints: 1000 },
      paymentMethods: methods.map(publicPaymentMethod),
      recentTransactions: recent.map((row) => ({
        id: row.id, reference: row.transaction_reference, type: row.transaction_type,
        sourceReference: row.source_reference, schoolName: row.school_name,
        amountMinor: row.amount_minor, createdAt: row.created_at,
      })),
      upcomingReleases: upcoming.map((row) => ({ ...row, amountMinor: row.commission_minor })),
    };
  });
}

export async function addPartnerPaymentMethod(actor: VerifiedPlatformActor, rawInput: unknown) {
  const input = paymentMethodInput.safeParse(rawInput);
  if (!input.success) throw new PartnerFinancialError(input.error.issues[0]?.message ?? "Payment destination is invalid.", 400, "INVALID_INPUT");
  if (input.data.methodType === "UPI" && !/^[A-Za-z0-9._-]{2,128}@[A-Za-z][A-Za-z0-9.-]{1,63}$/.test(input.data.upiId)) {
    throw new PartnerFinancialError("Enter a valid UPI ID.", 400, "INVALID_PAYMENT_DESTINATION");
  }
  if (input.data.methodType === "BANK" && input.data.accountNumber !== input.data.confirmAccountNumber) {
    throw new PartnerFinancialError("Bank account numbers do not match.", 400, "ACCOUNT_MISMATCH");
  }
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    await tx.$queryRaw`SELECT user_id FROM sales_partner_profiles WHERE user_id = ${actor.userId}::uuid FOR UPDATE`;
    const [count] = await tx.$queryRaw<Array<{ total: string }>>`
      SELECT count(*)::text AS total FROM partner_payment_methods WHERE partner_user_id = ${actor.userId}::uuid`;
    const isDefault = count?.total === "0";
    const id = randomUUID();
    const upiEncrypted = input.data.methodType === "UPI" ? encryptSensitiveFinancialField(input.data.upiId.toLowerCase()) : null;
    const bankEncrypted = input.data.methodType === "BANK" ? encryptSensitiveFinancialField(input.data.accountNumber) : null;
    const bankName = input.data.methodType === "BANK" ? input.data.bankName : null;
    const last4 = input.data.methodType === "BANK" ? input.data.accountNumber.slice(-4) : null;
    const ifsc = input.data.methodType === "BANK" ? input.data.ifsc : null;
    await tx.$executeRaw`INSERT INTO partner_payment_methods
      (id, partner_user_id, method_type, beneficiary_name, upi_id_encrypted, bank_name,
       account_number_encrypted, account_last4, ifsc, is_default)
      VALUES (${id}::uuid, ${actor.userId}::uuid, ${input.data.methodType}, ${input.data.beneficiaryName},
       ${upiEncrypted}, ${bankName}, ${bankEncrypted}, ${last4}, ${ifsc}, ${isDefault})`;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "sales.partner_payment_method.created", entityType: "PartnerPaymentMethod", entityId: id,
      metadata: { methodType: input.data.methodType, isDefault },
    });
    return { id, methodType: input.data.methodType, verificationStatus: "PENDING", isDefault };
  });
}

export async function setPartnerDefaultPaymentMethod(actor: VerifiedPlatformActor, methodId: string) {
  const id = z.uuid().safeParse(methodId);
  if (!id.success) throw new PartnerFinancialError("Payment method not found.", 404, "NOT_FOUND");
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    const [method] = await tx.$queryRaw<Array<{ id: string; verification_status: string }>>`
      SELECT id, verification_status FROM partner_payment_methods
      WHERE id = ${id.data}::uuid AND partner_user_id = ${actor.userId}::uuid FOR UPDATE`;
    if (!method || method.verification_status !== "VERIFIED") throw new PartnerFinancialError("Choose a verified payment destination.", 409, "PAYMENT_METHOD_UNVERIFIED");
    await tx.$executeRaw`UPDATE partner_payment_methods SET is_default = false WHERE partner_user_id = ${actor.userId}::uuid AND is_default`;
    await tx.$executeRaw`UPDATE partner_payment_methods SET is_default = true, updated_at = CURRENT_TIMESTAMP WHERE id = ${id.data}::uuid`;
    return { id: id.data, isDefault: true };
  });
}

export async function createPartnerWithdrawal(actor: VerifiedPlatformActor, rawInput: unknown) {
  const parsed = z.object({ paymentMethodId: z.uuid(), amountMinor: z.string().regex(/^[1-9][0-9]{0,18}$/), idempotencyKey: z.string().trim().min(16).max(128) }).strict().safeParse(rawInput);
  if (!parsed.success) throw new PartnerFinancialError(parsed.error.issues[0]?.message ?? "Withdrawal request is invalid.", 400, "INVALID_INPUT");
  assertMinor(parsed.data.amountMinor);
  return platformTx(actor, async (tx) => {
    const profile = await requirePartner(tx, actor, true);
    const [duplicate] = await tx.$queryRaw<Array<{ id: string; request_reference: string; amount_minor: string; payment_method_id: string; status: string }>>`
      SELECT id, request_reference, amount_minor, payment_method_id, status FROM partner_withdrawal_requests
      WHERE partner_user_id = ${actor.userId}::uuid AND idempotency_key = ${parsed.data.idempotencyKey}`;
    if (duplicate) {
      if (duplicate.amount_minor !== parsed.data.amountMinor || duplicate.payment_method_id !== parsed.data.paymentMethodId) {
        throw new PartnerFinancialError("This idempotency key was already used for another withdrawal.", 409, "IDEMPOTENCY_CONFLICT");
      }
      return { id: duplicate.id, requestReference: duplicate.request_reference, status: duplicate.status, duplicate: true };
    }
    const [policy] = await tx.$queryRaw<Array<{ active: boolean; minimum_withdrawal_minor: string; maximum_withdrawal_minor: string | null; effective_at: Date }>>`
      SELECT active, minimum_withdrawal_minor, maximum_withdrawal_minor, effective_at
      FROM sales_partner_commission_policy_versions WHERE effective_at <= CURRENT_DATE
      ORDER BY effective_at DESC, version DESC LIMIT 1`;
    if (!policy?.active || policy.effective_at > new Date()) throw new PartnerFinancialError("Partner withdrawals are not currently enabled.", 409, "WITHDRAWALS_DISABLED");
    const amount = BigInt(parsed.data.amountMinor);
    if (amount < BigInt(policy.minimum_withdrawal_minor)) throw new PartnerFinancialError("Withdrawal is below the configured minimum.", 400, "BELOW_MINIMUM");
    if (policy.maximum_withdrawal_minor && amount > BigInt(policy.maximum_withdrawal_minor)) throw new PartnerFinancialError("Withdrawal is above the configured maximum.", 400, "ABOVE_MAXIMUM");
    const [method] = await tx.$queryRaw<Array<{
      id: string; method_type: string; beneficiary_name: string; upi_id_encrypted: string | null;
      bank_name: string | null; account_number_encrypted: string | null; account_last4: string | null; ifsc: string | null;
    }>>`SELECT id, method_type, beneficiary_name, upi_id_encrypted, bank_name, account_number_encrypted, account_last4, ifsc
      FROM partner_payment_methods WHERE id = ${parsed.data.paymentMethodId}::uuid
        AND partner_user_id = ${actor.userId}::uuid AND verification_status = 'VERIFIED' FOR SHARE`;
    if (!method) throw new PartnerFinancialError("A verified payment destination is required.", 409, "PAYMENT_METHOD_UNVERIFIED");
    await tx.$queryRaw`SELECT user_id FROM sales_partner_profiles WHERE user_id = ${actor.userId}::uuid FOR UPDATE`;
    const [racedDuplicate] = await tx.$queryRaw<Array<{ id: string; request_reference: string; amount_minor: string; payment_method_id: string; status: string }>>`
      SELECT id, request_reference, amount_minor, payment_method_id, status FROM partner_withdrawal_requests
      WHERE partner_user_id = ${actor.userId}::uuid AND idempotency_key = ${parsed.data.idempotencyKey}`;
    if (racedDuplicate) {
      if (racedDuplicate.amount_minor !== parsed.data.amountMinor || racedDuplicate.payment_method_id !== parsed.data.paymentMethodId) {
        throw new PartnerFinancialError("This idempotency key was already used for another withdrawal.", 409, "IDEMPOTENCY_CONFLICT");
      }
      return { id: racedDuplicate.id, requestReference: racedDuplicate.request_reference, status: racedDuplicate.status, duplicate: true };
    }
    await releaseMaturedPartnerCommissions(tx, actor.userId);
    const balances = await getPartnerLedgerBalances(tx, actor.userId);
    const available = balances.get("PARTNER_AVAILABLE") ?? 0n;
    if (available < amount) throw new PartnerFinancialError("Available wallet balance is insufficient.", 409, "INSUFFICIENT_BALANCE");
    const schoolBalances = await tx.$queryRaw<Array<{ school_id: string | null; available_minor: string }>>`
      SELECT e.school_id, sum(e.credit_minor::numeric - e.debit_minor::numeric)::text AS available_minor
      FROM financial_ledger_entries e JOIN financial_ledger_accounts a ON a.id = e.account_id
      WHERE e.partner_user_id = ${actor.userId}::uuid AND a.account_code = 'PARTNER_AVAILABLE'
      GROUP BY e.school_id ORDER BY min(e.created_at), e.school_id`;
    const allocations: Array<{ schoolId: string | null; amountMinor: bigint }> = [];
    let remaining = amount;
    for (const row of schoolBalances) {
      const schoolAvailable = BigInt(row.available_minor);
      if (schoolAvailable <= 0n || remaining <= 0n) continue;
      const allocation = schoolAvailable < remaining ? schoolAvailable : remaining;
      allocations.push({ schoolId: row.school_id, amountMinor: allocation });
      remaining -= allocation;
    }
    if (remaining > 0n) throw new PartnerFinancialError("Available commission allocations could not be reconciled.", 409, "LEDGER_RECONCILIATION_REQUIRED");
    const encryptedSnapshot = {
      methodType: method.method_type, beneficiaryName: method.beneficiary_name,
      upiIdEncrypted: method.upi_id_encrypted, bankName: method.bank_name,
      accountNumberEncrypted: method.account_number_encrypted, accountLast4: method.account_last4, ifsc: method.ifsc,
    };
    const withdrawalId = randomUUID();
    const reference = withdrawalReference();
    const reserve = await postPartnerFinancialLedgerTransaction(tx, {
      idempotencyKey: `withdrawal-reserve:${parsed.data.idempotencyKey}`,
      transactionType: "WITHDRAWAL_RESERVE", partnerUserId: actor.userId, sourceReference: reference,
      metadata: { withdrawalReference: reference, paymentMethodId: method.id },
      entries: allocations.flatMap((allocation) => [
        { accountCode: "PARTNER_AVAILABLE", partnerUserId: actor.userId, schoolId: allocation.schoolId, debitMinor: allocation.amountMinor },
        { accountCode: "PARTNER_RESERVED", partnerUserId: actor.userId, schoolId: allocation.schoolId, creditMinor: allocation.amountMinor },
      ]),
    });
    await tx.$executeRaw`INSERT INTO partner_withdrawal_requests
      (id, request_reference, partner_user_id, payment_method_id, amount_minor, idempotency_key,
       payment_destination_snapshot, reserved_ledger_transaction_id)
      VALUES (${withdrawalId}::uuid, ${reference}, ${actor.userId}::uuid, ${method.id}::uuid,
       ${parsed.data.amountMinor}, ${parsed.data.idempotencyKey}, ${JSON.stringify(encryptedSnapshot)}::jsonb, ${reserve.id}::uuid)`;
    for (const allocation of allocations) await tx.$executeRaw`INSERT INTO partner_withdrawal_allocations
      (withdrawal_id, school_id, amount_minor) VALUES (${withdrawalId}::uuid, ${allocation.schoolId}::uuid, ${allocation.amountMinor.toString()})`;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "sales.partner_withdrawal.requested", entityType: "PartnerWithdrawalRequest", entityId: withdrawalId,
      metadata: { requestReference: reference, amountMinor: parsed.data.amountMinor, paymentMethodId: method.id, partnerStatus: profile.status },
    });
    return { id: withdrawalId, requestReference: reference, amountMinor: parsed.data.amountMinor, status: "REQUESTED", duplicate: false };
  });
}

export async function listPartnerWithdrawals(actor: VerifiedPlatformActor) {
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT w.id, w.request_reference, w.amount_minor, w.currency, w.status, w.reason, w.requested_at,
        w.approved_at, w.processed_at, w.paid_at, w.settlement_reference,
        m.method_type, m.beneficiary_name, m.bank_name, m.account_last4, m.ifsc
      FROM partner_withdrawal_requests w JOIN partner_payment_methods m ON m.id = w.payment_method_id
      WHERE w.partner_user_id = ${actor.userId}::uuid ORDER BY w.requested_at DESC LIMIT 100`;
    return rows.map((row) => ({
      id: row.id, requestReference: row.request_reference, amountMinor: row.amount_minor,
      currency: row.currency, status: row.status, reason: row.reason, requestedAt: row.requested_at,
      approvedAt: row.approved_at, processedAt: row.processed_at, paidAt: row.paid_at,
      settlementReference: row.settlement_reference, methodType: row.method_type,
      beneficiaryName: row.beneficiary_name, maskedDestination: row.method_type === "BANK"
        ? `•••• ${row.account_last4 ?? "••••"} · ${row.ifsc ?? ""}` : "UPI destination on file",
    }));
  });
}

export async function getPartnerWithdrawalDetail(actor: VerifiedPlatformActor, withdrawalId: string) {
  const id = z.uuid().safeParse(withdrawalId);
  if (!id.success) throw new PartnerFinancialError("Withdrawal request not found.", 404, "NOT_FOUND");
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    const [row] = await tx.$queryRaw<Array<Record<string, unknown>>>`SELECT w.id, w.request_reference, w.amount_minor,
      w.currency, w.status, w.reason, w.requested_at, w.approved_at, w.processed_at, w.paid_at,
      w.settlement_reference, w.payment_destination_snapshot,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('id', attempt.id, 'attemptNumber', attempt.attempt_number,
        'status', attempt.status, 'transferReference', attempt.transfer_reference, 'reason', attempt.reason,
        'createdAt', attempt.created_at, 'updatedAt', attempt.updated_at) ORDER BY attempt.attempt_number)
        FROM partner_payout_attempts attempt WHERE attempt.withdrawal_id = w.id), '[]'::jsonb) AS payout_attempts
      FROM partner_withdrawal_requests w
      WHERE w.id = ${id.data}::uuid AND w.partner_user_id = ${actor.userId}::uuid`;
    if (!row) throw new PartnerFinancialError("Withdrawal request not found.", 404, "NOT_FOUND");
    const destination = adminDestination(row.payment_destination_snapshot);
    const publicRow = Object.fromEntries(Object.entries(row).filter(([key]) => key !== "payment_destination_snapshot"));
    const maskedDestination = destination.methodType === "UPI" && destination.destination
      ? `${destination.destination.slice(0, 2)}${"•".repeat(Math.max(2, destination.destination.split("@")[0]!.length - 2))}@${destination.destination.split("@")[1] ?? "•••"}`
      : `•••• ${destination.accountLast4 ?? "••••"} · ${destination.ifsc ?? ""}`;
    return { ...publicRow, paymentDestination: { methodType: destination.methodType, beneficiaryName: destination.beneficiaryName,
      bankName: destination.bankName, ifsc: destination.ifsc, maskedDestination } };
  });
}

async function releaseWithdrawal(tx: Prisma.TransactionClient, withdrawal: { id: string; partner_user_id: string; amount_minor: string; request_reference: string }) {
  const allocations = await tx.$queryRaw<Array<{ school_id: string | null; amount_minor: string }>>`
    SELECT school_id, amount_minor FROM partner_withdrawal_allocations WHERE withdrawal_id = ${withdrawal.id}::uuid ORDER BY id`;
  const pieces = allocations.length ? allocations.map((allocation) => ({ schoolId: allocation.school_id, amountMinor: BigInt(allocation.amount_minor) }))
    : [{ schoolId: null, amountMinor: BigInt(withdrawal.amount_minor) }];
  return postPartnerFinancialLedgerTransaction(tx, {
    idempotencyKey: `withdrawal-release:${withdrawal.id}`,
    transactionType: "WITHDRAWAL_RELEASE", partnerUserId: withdrawal.partner_user_id,
    sourceReference: withdrawal.request_reference, metadata: { withdrawalReference: withdrawal.request_reference },
    entries: pieces.flatMap((piece) => [
      { accountCode: "PARTNER_RESERVED", partnerUserId: withdrawal.partner_user_id, schoolId: piece.schoolId, debitMinor: piece.amountMinor },
      { accountCode: "PARTNER_AVAILABLE", partnerUserId: withdrawal.partner_user_id, schoolId: piece.schoolId, creditMinor: piece.amountMinor },
    ]),
  });
}

async function syncPayoutBatchItem(tx: Prisma.TransactionClient, withdrawalId: string, status: "PROCESSING" | "PAID" | "FAILED" | "RECONCILIATION") {
  const itemStatus = status === "RECONCILIATION" ? "PROCESSING" : status;
  await tx.$executeRaw`UPDATE partner_payout_batch_items SET status = ${itemStatus}, updated_at = CURRENT_TIMESTAMP
    WHERE withdrawal_id = ${withdrawalId}::uuid AND status IN ('INCLUDED','PROCESSING')`;
  const batches = await tx.$queryRaw<Array<{ batch_id: string }>>`
    SELECT DISTINCT batch_id FROM partner_payout_batch_items WHERE withdrawal_id = ${withdrawalId}::uuid`;
  for (const batch of batches) {
    const [state] = await tx.$queryRaw<Array<{ open_count: number }>>`
      SELECT count(*)::int AS open_count FROM partner_payout_batch_items
      WHERE batch_id = ${batch.batch_id}::uuid AND status IN ('INCLUDED','PROCESSING')`;
    if (status === "RECONCILIATION") {
      await tx.$executeRaw`UPDATE partner_payout_batches SET status = 'RECONCILIATION', updated_at = CURRENT_TIMESTAMP WHERE id = ${batch.batch_id}::uuid`;
    } else if ((state?.open_count ?? 0) === 0) {
      await tx.$executeRaw`UPDATE partner_payout_batches SET status = 'CLOSED', updated_at = CURRENT_TIMESTAMP WHERE id = ${batch.batch_id}::uuid AND status <> 'CANCELLED'`;
    } else {
      await tx.$executeRaw`UPDATE partner_payout_batches SET status = 'PROCESSING', updated_at = CURRENT_TIMESTAMP WHERE id = ${batch.batch_id}::uuid AND status = 'APPROVED'`;
    }
  }
}

export async function cancelPartnerWithdrawal(actor: VerifiedPlatformActor, withdrawalId: string) {
  const id = z.uuid().safeParse(withdrawalId);
  if (!id.success) throw new PartnerFinancialError("Withdrawal request not found.", 404, "NOT_FOUND");
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    const [withdrawal] = await tx.$queryRaw<Array<{ id: string; partner_user_id: string; amount_minor: string; request_reference: string; status: string }>>`
      SELECT id, partner_user_id, amount_minor, request_reference, status FROM partner_withdrawal_requests
      WHERE id = ${id.data}::uuid AND partner_user_id = ${actor.userId}::uuid FOR UPDATE`;
    if (!withdrawal) throw new PartnerFinancialError("Withdrawal request not found.", 404, "NOT_FOUND");
    if (!["REQUESTED", "UNDER_REVIEW"].includes(withdrawal.status)) throw new PartnerFinancialError("This withdrawal can no longer be cancelled.", 409, "INVALID_STATUS");
    await releaseWithdrawal(tx, withdrawal);
    await tx.$executeRaw`UPDATE partner_withdrawal_requests SET status = 'CANCELLED', updated_at = CURRENT_TIMESTAMP
      WHERE id = ${id.data}::uuid`;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "sales.partner_withdrawal.cancelled", entityType: "PartnerWithdrawalRequest", entityId: id.data,
      metadata: { requestReference: withdrawal.request_reference, amountMinor: withdrawal.amount_minor },
    });
    return { id: id.data, status: "CANCELLED" };
  });
}

function adminDestination(snapshot: unknown) {
  const value = snapshot as { methodType?: string; beneficiaryName?: string; upiIdEncrypted?: string | null; bankName?: string | null; accountNumberEncrypted?: string | null; accountLast4?: string | null; ifsc?: string | null };
  let destination: string | null = null;
  try {
    if (value.methodType === "UPI" && value.upiIdEncrypted) destination = decryptSensitiveFinancialField(value.upiIdEncrypted);
    if (value.methodType === "BANK" && value.accountNumberEncrypted) destination = decryptSensitiveFinancialField(value.accountNumberEncrypted);
  } catch { destination = null; }
  return { methodType: value.methodType, beneficiaryName: value.beneficiaryName, destination, bankName: value.bankName, accountLast4: value.accountLast4, ifsc: value.ifsc };
}

export async function listAdminPartnerWithdrawals(actor: VerifiedPlatformActor, requestedStatus?: string | null) {
  return platformTx(actor, async (tx) => {
    await requireAdmin(tx, actor);
    const status = requestedStatus && ["REQUESTED", "UNDER_REVIEW", "APPROVED", "PROCESSING", "PAID", "REJECTED", "CANCELLED", "FAILED", "RECONCILIATION_REQUIRED"].includes(requestedStatus) ? requestedStatus : null;
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT w.id, w.request_reference, w.partner_user_id, u.display_name AS partner_name, p.partner_id,
        w.amount_minor, w.currency, w.status, w.reason, w.requested_at, w.approved_by, w.approved_at,
        w.processed_by, w.processed_at, w.paid_at, w.settlement_reference, w.payment_destination_snapshot,
        m.method_type, m.verification_status,
        COALESCE((SELECT jsonb_agg(jsonb_build_object('id', a.id, 'status', a.status,
          'attemptNumber', a.attempt_number, 'initiatedBy', a.initiated_by,
          'confirmedBy', a.confirmed_by, 'transferReference', a.transfer_reference, 'reason', a.reason,
          'createdAt', a.created_at) ORDER BY a.attempt_number)
          FROM partner_payout_attempts a WHERE a.withdrawal_id = w.id), '[]'::jsonb) AS payout_attempts
      FROM partner_withdrawal_requests w JOIN users u ON u.id = w.partner_user_id
      LEFT JOIN sales_partner_profiles p ON p.user_id = w.partner_user_id
      JOIN partner_payment_methods m ON m.id = w.payment_method_id
      WHERE (${status}::varchar IS NULL OR w.status = ${status})
      ORDER BY CASE w.status WHEN 'REQUESTED' THEN 0 WHEN 'UNDER_REVIEW' THEN 1 WHEN 'APPROVED' THEN 2 ELSE 3 END, w.requested_at, w.id LIMIT 250`;
    return rows.map((row) => ({
      id: row.id, requestReference: row.request_reference, partnerUserId: row.partner_user_id,
      partnerName: row.partner_name, partnerId: row.partner_id, amountMinor: row.amount_minor,
      currency: row.currency, status: row.status, reason: row.reason, requestedAt: row.requested_at,
      approvedBy: row.approved_by, approvedAt: row.approved_at, processedBy: row.processed_by,
      processedAt: row.processed_at, paidAt: row.paid_at, settlementReference: row.settlement_reference,
      paymentMethodVerificationStatus: row.verification_status,
      paymentDestination: adminDestination(row.payment_destination_snapshot),
      payoutAttempts: row.payout_attempts,
    }));
  });
}

export async function listAdminPartnerPaymentMethods(actor: VerifiedPlatformActor) {
  return platformTx(actor, async (tx) => {
    await requireAdmin(tx, actor);
    const rows = await tx.$queryRaw<Array<{
      id: string; partner_user_id: string; partner_name: string; partner_id: string | null;
      method_type: string; beneficiary_name: string; upi_id_encrypted: string | null; bank_name: string | null;
      account_number_encrypted: string | null; account_last4: string | null; ifsc: string | null;
      verification_status: string; verification_note: string | null; created_at: Date;
    }>>`SELECT m.id, m.partner_user_id, u.display_name AS partner_name, p.partner_id, m.method_type,
      m.beneficiary_name, m.upi_id_encrypted, m.bank_name, m.account_number_encrypted,
      m.account_last4, m.ifsc, m.verification_status, m.verification_note, m.created_at
      FROM partner_payment_methods m JOIN users u ON u.id = m.partner_user_id
      LEFT JOIN sales_partner_profiles p ON p.user_id = m.partner_user_id
      ORDER BY CASE m.verification_status WHEN 'PENDING' THEN 0 ELSE 1 END, m.created_at DESC LIMIT 250`;
    return rows.map((row) => {
      let destination: string | null = null;
      try {
        const encrypted = row.method_type === "UPI" ? row.upi_id_encrypted : row.account_number_encrypted;
        if (encrypted) destination = decryptSensitiveFinancialField(encrypted);
      } catch { destination = null; }
      return {
        id: row.id, partnerUserId: row.partner_user_id, partnerName: row.partner_name,
        partnerId: row.partner_id, methodType: row.method_type, beneficiaryName: row.beneficiary_name,
        destination, bankName: row.bank_name, accountLast4: row.account_last4, ifsc: row.ifsc,
        verificationStatus: row.verification_status, verificationNote: row.verification_note, createdAt: row.created_at,
      };
    });
  });
}

export async function reviewPartnerPaymentMethod(actor: VerifiedPlatformActor, paymentMethodId: string, rawInput: unknown) {
  const id = z.uuid().safeParse(paymentMethodId);
  const input = z.object({ decision: z.enum(["VERIFY", "REJECT"]), reason: z.string().trim().max(500).optional() }).strict().safeParse(rawInput);
  if (!id.success || !input.success || (input.data.decision === "REJECT" && !input.data.reason)) throw new PartnerFinancialError("A valid payment verification decision and rejection reason are required.", 400, "INVALID_INPUT");
  return platformTx(actor, async (tx) => {
    await requireAdmin(tx, actor);
    const [method] = await tx.$queryRaw<Array<{ id: string; verification_status: string; partner_user_id: string }>>`
      SELECT id, verification_status, partner_user_id FROM partner_payment_methods WHERE id = ${id.data}::uuid FOR UPDATE`;
    if (!method) throw new PartnerFinancialError("Payment method not found.", 404, "NOT_FOUND");
    if (method.verification_status !== "PENDING") throw new PartnerFinancialError("Only pending payment destinations can be reviewed.", 409, "INVALID_STATUS");
    const status = input.data.decision === "VERIFY" ? "VERIFIED" : "REJECTED";
    await tx.$executeRaw`UPDATE partner_payment_methods SET verification_status = ${status},
      verified_by = ${actor.platformMembershipId!}::uuid, verified_at = CURRENT_TIMESTAMP,
      verification_note = ${input.data.reason ?? null}, updated_at = CURRENT_TIMESTAMP WHERE id = ${id.data}::uuid`;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: input.data.decision === "VERIFY" ? "sales.partner_payment_method.verified" : "sales.partner_payment_method.rejected",
      entityType: "PartnerPaymentMethod", entityId: id.data,
      metadata: { partnerUserId: method.partner_user_id, reason: input.data.reason ?? null },
    });
    return { id: id.data, verificationStatus: status };
  });
}

export async function updateAdminPartnerWithdrawal(actor: VerifiedPlatformActor, withdrawalId: string, rawInput: unknown) {
  const id = z.uuid().safeParse(withdrawalId);
  const input = z.object({
    action: z.enum(["REVIEW", "APPROVE", "REJECT", "START_PAYOUT", "CONFIRM_PAYOUT"]),
    reason: z.string().trim().min(3).max(500).optional(), idempotencyKey: z.string().trim().min(12).max(180).optional(),
    attemptId: z.uuid().optional(), outcome: z.enum(["PAID", "FAILED", "UNKNOWN"]).optional(),
    transferReference: z.string().trim().min(4).max(128).optional(),
  }).strict().safeParse(rawInput);
  if (!id.success || !input.success) throw new PartnerFinancialError(input.success ? "Withdrawal request not found." : input.error.issues[0]?.message ?? "Enter a valid payout action.", 400, "INVALID_INPUT");
  return platformTx(actor, async (tx) => {
    await requireAdmin(tx, actor);
    const [withdrawal] = await tx.$queryRaw<Array<{
      id: string; partner_user_id: string; request_reference: string; amount_minor: string; status: string;
      approved_by: string | null; reserved_ledger_transaction_id: string | null;
      payment_destination_snapshot: unknown;
    }>>`SELECT id, partner_user_id, request_reference, amount_minor, status, approved_by, reserved_ledger_transaction_id,
      payment_destination_snapshot
      FROM partner_withdrawal_requests WHERE id = ${id.data}::uuid FOR UPDATE`;
    if (!withdrawal) throw new PartnerFinancialError("Withdrawal request not found.", 404, "NOT_FOUND");
    let nextStatus = withdrawal.status;
    let result: Record<string, unknown> = { id: id.data };
    const action = input.data;
    if (action.action === "REVIEW") {
      if (withdrawal.status !== "REQUESTED") throw new PartnerFinancialError("Only requested withdrawals can enter review.", 409, "INVALID_STATUS");
      nextStatus = "UNDER_REVIEW";
    } else if (action.action === "APPROVE") {
      if (!["REQUESTED", "UNDER_REVIEW"].includes(withdrawal.status)) throw new PartnerFinancialError("This withdrawal cannot be approved.", 409, "INVALID_STATUS");
      nextStatus = "APPROVED";
      await tx.$executeRaw`UPDATE partner_withdrawal_requests SET approved_by = ${actor.platformMembershipId!}::uuid,
        approved_at = CURRENT_TIMESTAMP, reason = ${action.reason ?? null}, updated_at = CURRENT_TIMESTAMP WHERE id = ${id.data}::uuid`;
    } else if (action.action === "REJECT") {
      if (!["REQUESTED", "UNDER_REVIEW"].includes(withdrawal.status) || !action.reason) throw new PartnerFinancialError("A requested or reviewed withdrawal and a rejection reason are required.", 409, "INVALID_STATUS");
      await releaseWithdrawal(tx, withdrawal);
      nextStatus = "REJECTED";
      await tx.$executeRaw`UPDATE partner_withdrawal_requests SET rejected_at = CURRENT_TIMESTAMP,
        processed_by = ${actor.platformMembershipId!}::uuid, processed_at = CURRENT_TIMESTAMP, reason = ${action.reason}, updated_at = CURRENT_TIMESTAMP WHERE id = ${id.data}::uuid`;
    } else if (action.action === "START_PAYOUT") {
      if (!action.idempotencyKey) throw new PartnerFinancialError("A payout attempt idempotency key is required.", 400, "INVALID_INPUT");
      const [existing] = await tx.$queryRaw<Array<{ id: string; status: string; withdrawal_id: string }>>`SELECT id, status, withdrawal_id FROM partner_payout_attempts WHERE idempotency_key = ${action.idempotencyKey}`;
      if (existing) {
        if (existing.withdrawal_id !== id.data) throw new PartnerFinancialError("This payout idempotency key was used for another withdrawal.", 409, "IDEMPOTENCY_CONFLICT");
        return { id: id.data, attemptId: existing.id, status: withdrawal.status, duplicate: true };
      }
      const [batchItem] = await tx.$queryRaw<Array<{ batch_status: string }>>`SELECT batch.status AS batch_status
        FROM partner_payout_batch_items item JOIN partner_payout_batches batch ON batch.id = item.batch_id
        WHERE item.withdrawal_id = ${id.data}::uuid AND item.status = 'INCLUDED' LIMIT 1`;
      if (batchItem?.batch_status === "DRAFT") throw new PartnerFinancialError("Approve or cancel the monthly payout batch before starting this transfer.", 409, "BATCH_NOT_APPROVED");
      if (withdrawal.status !== "APPROVED" || !withdrawal.approved_by || withdrawal.approved_by === actor.platformMembershipId) {
        throw new PartnerFinancialError("An Admin other than the approver must start this payout.", 403, "INDEPENDENT_PAYOUT_CONTROL");
      }
      let payoutProvider: ReturnType<typeof configuredPartnerPayoutProvider>;
      try { payoutProvider = configuredPartnerPayoutProvider(); }
      catch {
        throw new PartnerFinancialError("The configured payout provider has no enabled adapter. Use the manual payout workflow or disable provider mode.", 503, "PAYOUT_PROVIDER_UNAVAILABLE");
      }
      const providerAttempt = await payoutProvider.initiatePayout({
        withdrawalId: withdrawal.id,
        withdrawalReference: withdrawal.request_reference,
        amountMinor: withdrawal.amount_minor,
        currency: "INR",
        idempotencyKey: action.idempotencyKey,
        beneficiarySnapshot: withdrawal.payment_destination_snapshot,
      });
      const [last] = await tx.$queryRaw<Array<{ attempt_number: number }>>`SELECT COALESCE(max(attempt_number), 0) AS attempt_number FROM partner_payout_attempts WHERE withdrawal_id = ${id.data}::uuid`;
      const attemptId = randomUUID();
      await tx.$executeRaw`INSERT INTO partner_payout_attempts
        (id, withdrawal_id, attempt_number, provider, status, idempotency_key, initiated_by)
        VALUES (${attemptId}::uuid, ${id.data}::uuid, ${(last?.attempt_number ?? 0) + 1}, ${providerAttempt.provider},
          ${providerAttempt.status}, ${action.idempotencyKey}, ${actor.platformMembershipId!}::uuid)`;
      nextStatus = "PROCESSING";
      await tx.$executeRaw`UPDATE partner_withdrawal_requests SET processed_by = ${actor.platformMembershipId!}::uuid,
        processed_at = CURRENT_TIMESTAMP, reason = ${action.reason ?? null}, updated_at = CURRENT_TIMESTAMP WHERE id = ${id.data}::uuid`;
      await syncPayoutBatchItem(tx, id.data, "PROCESSING");
      result = { ...result, attemptId, provider: providerAttempt.provider, requiresManualConfirmation: providerAttempt.requiresManualConfirmation };
    } else {
      if (!action.attemptId || !action.outcome) throw new PartnerFinancialError("Choose a payout attempt and confirmed outcome.", 400, "INVALID_INPUT");
      const [attempt] = await tx.$queryRaw<Array<{ id: string; status: string; initiated_by: string; transfer_reference: string | null }>>`
        SELECT id, status, initiated_by, transfer_reference FROM partner_payout_attempts
        WHERE id = ${action.attemptId}::uuid AND withdrawal_id = ${id.data}::uuid FOR UPDATE`;
      if (!attempt || !["PROCESSING", "UNKNOWN"].includes(attempt.status) || !["PROCESSING", "RECONCILIATION_REQUIRED"].includes(withdrawal.status)) throw new PartnerFinancialError("This payout attempt is not awaiting confirmation or reconciliation.", 409, "INVALID_STATUS");
      if (attempt.initiated_by === actor.platformMembershipId) {
        throw new PartnerFinancialError("Payout confirmation must be recorded by a different Admin from the transfer initiator.", 403, "INDEPENDENT_PAYOUT_CONTROL");
      }
      if (action.outcome === "PAID" && !action.transferReference) throw new PartnerFinancialError("A verified transfer reference is required to confirm payment.", 400, "TRANSFER_REFERENCE_REQUIRED");
      if (action.outcome === "FAILED" && !action.reason) throw new PartnerFinancialError("A confirmed failure reason is required before funds can be released.", 400, "FAILURE_REASON_REQUIRED");
      const attemptStatus = action.outcome;
      const reference = action.outcome === "PAID" ? action.transferReference! : null;
      await tx.$executeRaw`UPDATE partner_payout_attempts SET status = ${attemptStatus}, transfer_reference = ${reference},
        confirmed_by = ${actor.platformMembershipId!}::uuid, reason = ${action.reason ?? null}, updated_at = CURRENT_TIMESTAMP
        WHERE id = ${attempt.id}::uuid`;
      if (action.outcome === "PAID") {
        const allocations = await tx.$queryRaw<Array<{ school_id: string | null; amount_minor: string }>>`
          SELECT school_id, amount_minor FROM partner_withdrawal_allocations WHERE withdrawal_id = ${withdrawal.id}::uuid ORDER BY id`;
        const pieces = allocations.length ? allocations.map((allocation) => ({ schoolId: allocation.school_id, amountMinor: BigInt(allocation.amount_minor) }))
          : [{ schoolId: null, amountMinor: BigInt(withdrawal.amount_minor) }];
        const payment = await postPartnerFinancialLedgerTransaction(tx, {
          idempotencyKey: `withdrawal-paid:${withdrawal.id}`, transactionType: "WITHDRAWAL_PAID",
          partnerUserId: withdrawal.partner_user_id, sourceReference: reference, metadata: { withdrawalReference: withdrawal.request_reference, payoutAttemptId: attempt.id },
          entries: [
            ...pieces.map((piece) => ({ accountCode: "PARTNER_RESERVED", partnerUserId: withdrawal.partner_user_id, schoolId: piece.schoolId, debitMinor: piece.amountMinor })),
            { accountCode: "PLATFORM_CASH", creditMinor: BigInt(withdrawal.amount_minor) },
          ],
        });
        await tx.$executeRaw`UPDATE partner_withdrawal_requests SET status = 'PAID', paid_at = CURRENT_TIMESTAMP,
          settlement_reference = ${reference}, paid_ledger_transaction_id = ${payment.id}::uuid,
          processed_by = ${actor.platformMembershipId!}::uuid, processed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
          WHERE id = ${id.data}::uuid`;
        await syncPayoutBatchItem(tx, id.data, "PAID");
        nextStatus = "PAID";
      } else if (action.outcome === "FAILED") {
        await releaseWithdrawal(tx, withdrawal);
        await tx.$executeRaw`UPDATE partner_withdrawal_requests SET status = 'FAILED', reason = ${action.reason},
          processed_by = ${actor.platformMembershipId!}::uuid, processed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
          WHERE id = ${id.data}::uuid`;
        await syncPayoutBatchItem(tx, id.data, "FAILED");
        nextStatus = "FAILED";
      } else {
        await tx.$executeRaw`UPDATE partner_withdrawal_requests SET status = 'RECONCILIATION_REQUIRED', reason = ${action.reason ?? "Provider outcome is unknown; reserved amount remains protected."}, updated_at = CURRENT_TIMESTAMP
          WHERE id = ${id.data}::uuid`;
        await syncPayoutBatchItem(tx, id.data, "RECONCILIATION");
        nextStatus = "RECONCILIATION_REQUIRED";
      }
      result = { ...result, attemptId: attempt.id, outcome: action.outcome };
    }
    if (action.action !== "CONFIRM_PAYOUT") {
      await tx.$executeRaw`UPDATE partner_withdrawal_requests SET status = ${nextStatus}, updated_at = CURRENT_TIMESTAMP WHERE id = ${id.data}::uuid`;
    }
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: `sales.partner_withdrawal.${action.action.toLowerCase()}`, entityType: "PartnerWithdrawalRequest", entityId: id.data,
      metadata: { requestReference: withdrawal.request_reference, previousStatus: withdrawal.status, status: nextStatus,
        amountMinor: withdrawal.amount_minor, reason: action.reason ?? null, outcome: action.outcome ?? null },
    });
    return { ...result, status: nextStatus, duplicate: false };
  });
}

export async function listPartnerCommissionEvents(actor: VerifiedPlatformActor) {
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    const [rows, schools] = await Promise.all([
      tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT e.id, e.event_reference, e.kind, e.status, e.school_id,
        e.invoice_id, e.payment_id, e.collected_amount_minor, e.eligible_basis_minor, e.commission_minor,
        e.rate_basis_points, e.policy_version, e.hold_until, e.created_at
      FROM sales_partner_commission_events e
      WHERE e.partner_user_id = ${actor.userId}::uuid ORDER BY e.created_at DESC, e.id DESC LIMIT 250`,
      getPartnerAttributedSchools(tx),
    ]);
    const schoolNames = new Map(schools.map((school) => [school.school_id, school.school_name]));
    return rows.map((row) => ({ ...row, school_name: schoolNames.get(String(row.school_id)) ?? "Attributed school" }));
  });
}

export async function getPartnerCommissionEvent(actor: VerifiedPlatformActor, commissionId: string) {
  const id = z.uuid().safeParse(commissionId);
  if (!id.success) throw new PartnerFinancialError("Commission record not found.", 404, "NOT_FOUND");
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    const [row] = await tx.$queryRaw<Array<Record<string, unknown>>>`SELECT id, event_reference, source_reference,
      kind, status, school_id, invoice_id, payment_id, collected_amount_minor, eligible_basis_minor,
      commission_minor, rate_basis_points, policy_version, hold_until, metadata, created_at
      FROM sales_partner_commission_events WHERE id = ${id.data}::uuid AND partner_user_id = ${actor.userId}::uuid`;
    if (!row) throw new PartnerFinancialError("Commission record not found.", 404, "NOT_FOUND");
    const schools = await getPartnerAttributedSchools(tx);
    return { ...row, school_name: schools.find((school) => school.school_id === row.school_id)?.school_name ?? "Attributed school" };
  });
}

export async function listPartnerFinancialTransactions(actor: VerifiedPlatformActor) {
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`SELECT ledger_tx.id, ledger_tx.transaction_reference,
      ledger_tx.transaction_type, ledger_tx.source_reference, ledger_tx.created_at, school.name AS school_name,
      CASE WHEN ledger_tx.transaction_type = 'COMMISSION_EARNED' THEN COALESCE(commission.commission_minor, '0')
        WHEN ledger_tx.transaction_type = 'COMMISSION_REVERSAL' THEN COALESCE(refund.commission_minor, '0')
        ELSE GREATEST(COALESCE(sum(entry.debit_minor::numeric), 0), COALESCE(sum(entry.credit_minor::numeric), 0))::text END AS amount_minor,
      COALESCE(sum(entry.credit_minor::numeric - entry.debit_minor::numeric)
        FILTER (WHERE entry_account.account_code IN ('PARTNER_PENDING','PARTNER_AVAILABLE','PARTNER_RESERVED','PARTNER_RECOVERABLE')), 0)::text AS balance_change_minor
      FROM financial_ledger_transactions ledger_tx
      JOIN financial_ledger_entries entry ON entry.transaction_id = ledger_tx.id AND entry.partner_user_id = ${actor.userId}::uuid
      JOIN financial_ledger_accounts entry_account ON entry_account.id = entry.account_id
      LEFT JOIN schools school ON school.id = ledger_tx.school_id
      LEFT JOIN sales_partner_commission_events commission ON commission.id = ledger_tx.commission_event_id
      LEFT JOIN LATERAL (SELECT max(event.commission_minor::numeric)::text AS commission_minor
        FROM sales_partner_commission_events event WHERE event.kind = 'REFUND_ADJUSTMENT'
          AND event.source_reference = ledger_tx.source_reference AND event.partner_user_id = ${actor.userId}::uuid) refund ON true
      WHERE ledger_tx.partner_user_id = ${actor.userId}::uuid
      GROUP BY ledger_tx.id, ledger_tx.transaction_reference, ledger_tx.transaction_type, ledger_tx.source_reference,
        ledger_tx.created_at, school.name, commission.commission_minor, refund.commission_minor
      ORDER BY ledger_tx.created_at DESC, ledger_tx.id DESC LIMIT 250`;
    return rows;
  });
}

export async function listPartnerRenewals(actor: VerifiedPlatformActor) {
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    const [schools, policy] = await Promise.all([
      tx.$queryRaw<Array<Record<string, unknown>>>`SELECT * FROM public.sales_partner_my_renewals()`,
      tx.$queryRaw<Array<{ active: boolean; renewal_collection_rate_bps: number }>>`SELECT active, renewal_collection_rate_bps
        FROM sales_partner_commission_policy_versions WHERE effective_at <= CURRENT_DATE
        ORDER BY effective_at DESC, version DESC LIMIT 1`,
    ]);
    const now = new Date();
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const renewedSince = today - 90 * 86_400_000;
    const rate = BigInt(policy[0]?.active ? policy[0].renewal_collection_rate_bps : 0);
    const rows = schools.map((school) => {
      const renewalAt = school.renewal_at instanceof Date ? school.renewal_at : null;
      const dayDifference = renewalAt ? Math.floor((Date.UTC(renewalAt.getUTCFullYear(), renewalAt.getUTCMonth(), renewalAt.getUTCDate()) - today) / 86_400_000) : null;
      const eligibleMinor = BigInt(String(school.eligible_amount_minor ?? "0"));
      return { ...school, lastRenewalPaidAt: school.last_renewal_paid_at instanceof Date ? school.last_renewal_paid_at : null, daysUntilRenewal: dayDifference,
        estimatedCommissionMinor: ((eligibleMinor * rate + 5_000n) / 10_000n).toString(),
        estimateOnly: true };
    });
    const renewed = rows.filter((row) => row.lastRenewalPaidAt !== null && row.lastRenewalPaidAt.getTime() >= renewedSince);
    return { rateBasisPoints: Number(rate), sections: {
      today: rows.filter((row) => row.daysUntilRenewal === 0),
      next7Days: rows.filter((row) => row.daysUntilRenewal !== null && row.daysUntilRenewal >= 1 && row.daysUntilRenewal <= 7),
      next15Days: rows.filter((row) => row.daysUntilRenewal !== null && row.daysUntilRenewal >= 8 && row.daysUntilRenewal <= 15),
      next30Days: rows.filter((row) => row.daysUntilRenewal !== null && row.daysUntilRenewal >= 16 && row.daysUntilRenewal <= 30),
      next90Days: rows.filter((row) => row.daysUntilRenewal !== null && row.daysUntilRenewal >= 31 && row.daysUntilRenewal <= 90),
      overdue: rows.filter((row) => row.daysUntilRenewal !== null && row.daysUntilRenewal < 0),
      renewed,
    } };
  });
}

export async function listPartnerSchoolEarnings(actor: VerifiedPlatformActor) {
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    const [schools, commissions, balances, paid] = await Promise.all([
      getPartnerAttributedSchools(tx),
      tx.$queryRaw<Array<{ school_id: string; first_minor: string; renewal_minor: string; reversed_minor: string; eligible_collected_minor: string }>>`
        SELECT school_id,
          COALESCE(sum(commission_minor::numeric) FILTER (WHERE kind = 'FIRST_COLLECTION'), 0)::text AS first_minor,
          COALESCE(sum(commission_minor::numeric) FILTER (WHERE kind = 'RENEWAL_COLLECTION'), 0)::text AS renewal_minor,
          COALESCE(sum(commission_minor::numeric) FILTER (WHERE kind = 'REFUND_ADJUSTMENT'), 0)::text AS reversed_minor,
          COALESCE(sum(eligible_basis_minor::numeric) FILTER (WHERE kind IN ('FIRST_COLLECTION','RENEWAL_COLLECTION')), 0)::text AS eligible_collected_minor
        FROM sales_partner_commission_events WHERE partner_user_id = ${actor.userId}::uuid GROUP BY school_id`,
      tx.$queryRaw<Array<{ school_id: string; pending_minor: string; available_minor: string; reserved_minor: string }>>`
        SELECT e.school_id,
          COALESCE(sum(e.credit_minor::numeric - e.debit_minor::numeric) FILTER (WHERE a.account_code = 'PARTNER_PENDING'), 0)::text AS pending_minor,
          COALESCE(sum(e.credit_minor::numeric - e.debit_minor::numeric) FILTER (WHERE a.account_code = 'PARTNER_AVAILABLE'), 0)::text AS available_minor,
          COALESCE(sum(e.credit_minor::numeric - e.debit_minor::numeric) FILTER (WHERE a.account_code = 'PARTNER_RESERVED'), 0)::text AS reserved_minor
        FROM financial_ledger_entries e JOIN financial_ledger_accounts a ON a.id = e.account_id
        WHERE e.partner_user_id = ${actor.userId}::uuid AND e.school_id IS NOT NULL
          AND a.account_code IN ('PARTNER_PENDING','PARTNER_AVAILABLE','PARTNER_RESERVED') GROUP BY e.school_id`,
      tx.$queryRaw<Array<{ school_id: string; paid_minor: string }>>`
        SELECT allocation.school_id, COALESCE(sum(allocation.amount_minor::numeric), 0)::text AS paid_minor
        FROM partner_withdrawal_allocations allocation JOIN partner_withdrawal_requests request ON request.id = allocation.withdrawal_id
        WHERE request.partner_user_id = ${actor.userId}::uuid AND request.status = 'PAID' AND allocation.school_id IS NOT NULL
        GROUP BY allocation.school_id`,
    ]);
    const commissionsBySchool = new Map(commissions.map((row) => [row.school_id, row]));
    const balancesBySchool = new Map(balances.map((row) => [row.school_id, row]));
    const paidBySchool = new Map(paid.map((row) => [row.school_id, row.paid_minor]));
    return schools.map((school) => {
      const event = commissionsBySchool.get(school.school_id);
      const balance = balancesBySchool.get(school.school_id);
      return {
        schoolId: school.school_id, schoolName: school.school_name, schoolCode: school.school_code,
        attributedAt: school.attributed_at, lifecycle: school.lifecycle, planName: school.plan_name,
        subscriptionStatus: school.subscription_status, renewalAt: school.renewal_at,
        eligibleCollectedMinor: event?.eligible_collected_minor ?? "0",
        firstCommissionMinor: event?.first_minor ?? "0", renewalCommissionMinor: event?.renewal_minor ?? "0",
        reversedCommissionMinor: event?.reversed_minor ?? "0",
        netCommissionMinor: (BigInt(event?.first_minor ?? "0") + BigInt(event?.renewal_minor ?? "0") - BigInt(event?.reversed_minor ?? "0")).toString(),
        pendingMinor: balance?.pending_minor ?? "0", availableMinor: balance?.available_minor ?? "0",
        reservedMinor: balance?.reserved_minor ?? "0", paidMinor: paidBySchool.get(school.school_id) ?? "0",
      };
    });
  });
}

function csvCell(value: unknown) {
  const raw = value instanceof Date ? value.toISOString() : String(value ?? "");
  return `"${raw.replaceAll('"', '""')}"`;
}

function partnerStatementRange(fromInput: string, toInput: string) {
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  if (!datePattern.test(fromInput) || !datePattern.test(toInput) || fromInput > toInput) throw new PartnerFinancialError("Choose a valid statement date range.", 400, "INVALID_DATE_RANGE");
  const from = new Date(`${fromInput}T00:00:00.000Z`);
  const inclusiveEnd = new Date(`${toInput}T00:00:00.000Z`);
  if (!Number.isFinite(from.getTime()) || !Number.isFinite(inclusiveEnd.getTime())
    || from.toISOString().slice(0, 10) !== fromInput || inclusiveEnd.toISOString().slice(0, 10) !== toInput) {
    throw new PartnerFinancialError("Choose real calendar dates for this statement.", 400, "INVALID_DATE_RANGE");
  }
  const toExclusive = new Date(inclusiveEnd);
  toExclusive.setUTCDate(toExclusive.getUTCDate() + 1);
  if (!Number.isFinite(toExclusive.getTime()) || toExclusive.getTime() - from.getTime() > 366 * 86_400_000) {
    throw new PartnerFinancialError("A statement can cover up to 366 days.", 400, "INVALID_DATE_RANGE");
  }
  return { from, toExclusive };
}

export async function getPartnerFinancialStatementCsv(actor: VerifiedPlatformActor, fromInput: string, toInput: string) {
  const { from, toExclusive } = partnerStatementRange(fromInput, toInput);
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    const [opening] = await tx.$queryRaw<Array<{ balance_minor: string }>>`
      SELECT COALESCE(sum(e.credit_minor::numeric - e.debit_minor::numeric), 0)::text AS balance_minor
      FROM financial_ledger_entries e JOIN financial_ledger_accounts a ON a.id = e.account_id
      WHERE e.partner_user_id = ${actor.userId}::uuid
        AND a.account_code IN ('PARTNER_PENDING','PARTNER_AVAILABLE','PARTNER_RESERVED','PARTNER_RECOVERABLE')
        AND e.created_at < ${from}`;
    const rows = await tx.$queryRaw<Array<{
      created_at: Date; transaction_reference: string; transaction_type: string; school_name: string | null;
      amount_minor: string; source_reference: string | null;
    }>>`SELECT t.created_at, t.transaction_reference, t.transaction_type, s.name AS school_name,
      CASE WHEN t.transaction_type = 'COMMISSION_EARNED' THEN COALESCE(commission.commission_minor, '0')
        WHEN t.transaction_type = 'COMMISSION_REVERSAL' THEN COALESCE(refund.commission_minor, '0')
        ELSE GREATEST(COALESCE(sum(e.debit_minor::numeric), 0), COALESCE(sum(e.credit_minor::numeric), 0))::text END AS amount_minor,
      t.source_reference
      FROM financial_ledger_transactions t
      JOIN financial_ledger_entries e ON e.transaction_id = t.id AND e.partner_user_id = ${actor.userId}::uuid
      LEFT JOIN schools s ON s.id = t.school_id
      LEFT JOIN sales_partner_commission_events commission ON commission.id = t.commission_event_id
      LEFT JOIN LATERAL (SELECT max(event.commission_minor::numeric)::text AS commission_minor
        FROM sales_partner_commission_events event WHERE event.kind = 'REFUND_ADJUSTMENT'
          AND event.source_reference = t.source_reference AND event.partner_user_id = ${actor.userId}::uuid) refund ON true
      WHERE t.partner_user_id = ${actor.userId}::uuid AND t.created_at >= ${from} AND t.created_at < ${toExclusive}
      GROUP BY t.id, s.name, commission.commission_minor, refund.commission_minor
      ORDER BY t.created_at, t.id`;
    let running = BigInt(opening?.balance_minor ?? "0");
    const lines = [["Date UTC", "Transaction reference", "Type", "School", "Amount INR", "Source reference", "Ledger balance INR"].map(csvCell).join(",")];
    lines.push(["Opening balance", "", "", "", rupeesForCsv(running), "", rupeesForCsv(running)].map(csvCell).join(","));
    for (const row of rows) {
      const amount = BigInt(row.amount_minor);
      const type = row.transaction_type;
      const signed = ["COMMISSION_EARNED", "BONUS_CREDIT", "MANUAL_CREDIT"].includes(type)
        ? amount : ["COMMISSION_REVERSAL", "WITHDRAWAL_PAID", "MANUAL_DEBIT"].includes(type) ? -amount : 0n;
      running += signed;
      lines.push([row.created_at, row.transaction_reference, type, row.school_name,
        `${signed < 0n ? "-" : ""}${rupeesForCsv(amount)}`, row.source_reference, rupeesForCsv(running)].map(csvCell).join(","));
    }
    lines.push(["Closing balance", "", "", "", "", "", rupeesForCsv(running)].map(csvCell).join(","));
    return lines.join("\r\n");
  });
}

export async function getPartnerFinancialStatementPdf(actor: VerifiedPlatformActor, fromInput: string, toInput: string) {
  const { from, toExclusive } = partnerStatementRange(fromInput, toInput);
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    const [opening] = await tx.$queryRaw<Array<{ balance_minor: string }>>`
      SELECT COALESCE(sum(e.credit_minor::numeric - e.debit_minor::numeric), 0)::text AS balance_minor
      FROM financial_ledger_entries e JOIN financial_ledger_accounts a ON a.id = e.account_id
      WHERE e.partner_user_id = ${actor.userId}::uuid
        AND a.account_code IN ('PARTNER_PENDING','PARTNER_AVAILABLE','PARTNER_RESERVED','PARTNER_RECOVERABLE')
        AND e.created_at < ${from}`;
    const rows = await tx.$queryRaw<Array<{
      created_at: Date; transaction_reference: string; transaction_type: string; school_name: string | null; amount_minor: string;
    }>>`SELECT t.created_at, t.transaction_reference, t.transaction_type, s.name AS school_name,
      CASE WHEN t.transaction_type = 'COMMISSION_EARNED' THEN COALESCE(commission.commission_minor, '0')
        WHEN t.transaction_type = 'COMMISSION_REVERSAL' THEN COALESCE(refund.commission_minor, '0')
        ELSE GREATEST(COALESCE(sum(e.debit_minor::numeric), 0), COALESCE(sum(e.credit_minor::numeric), 0))::text END AS amount_minor
      FROM financial_ledger_transactions t
      JOIN financial_ledger_entries e ON e.transaction_id = t.id AND e.partner_user_id = ${actor.userId}::uuid
      LEFT JOIN schools s ON s.id = t.school_id
      LEFT JOIN sales_partner_commission_events commission ON commission.id = t.commission_event_id
      LEFT JOIN LATERAL (SELECT max(event.commission_minor::numeric)::text AS commission_minor
        FROM sales_partner_commission_events event WHERE event.kind = 'REFUND_ADJUSTMENT'
          AND event.source_reference = t.source_reference AND event.partner_user_id = ${actor.userId}::uuid) refund ON true
      WHERE t.partner_user_id = ${actor.userId}::uuid AND t.created_at >= ${from} AND t.created_at < ${toExclusive}
      GROUP BY t.id, s.name, commission.commission_minor, refund.commission_minor ORDER BY t.created_at, t.id`;
    const [partner] = await tx.$queryRaw<Array<{ display_name: string; partner_id: string }>>`
      SELECT u.display_name, p.partner_id FROM users u JOIN sales_partner_profiles p ON p.user_id = u.id WHERE u.id = ${actor.userId}::uuid`;
    let running = BigInt(opening?.balance_minor ?? "0");
    const statementRows = rows.map((row) => {
      const amount = BigInt(row.amount_minor);
      const signed = ["COMMISSION_EARNED", "BONUS_CREDIT", "MANUAL_CREDIT"].includes(row.transaction_type)
        ? amount : ["COMMISSION_REVERSAL", "WITHDRAWAL_PAID", "MANUAL_DEBIT"].includes(row.transaction_type) ? -amount : 0n;
      running += signed;
      return {
        date: row.created_at.toISOString().replace("T", " ").slice(0, 19) + " UTC",
        reference: row.transaction_reference,
        type: row.transaction_type,
        school: row.school_name ?? "",
        signedMinor: signed.toString(),
      };
    });
    return generateFinancialStatementPdf({
      documentNumber: `ARC-ST-${fromInput.replaceAll("-", "")}-${randomBytes(3).toString("hex").toUpperCase()}`,
      partnerName: `${partner?.display_name ?? "Sales Partner"} (${partner?.partner_id ?? actor.userId})`,
      from: fromInput,
      to: toInput,
      openingBalanceMinor: opening?.balance_minor ?? "0",
      closingBalanceMinor: running.toString(),
      rows: statementRows,
    });
  });
}

function rupeesForCsv(minor: bigint) {
  const negative = minor < 0n;
  const value = negative ? -minor : minor;
  return `${negative ? "-" : ""}${value / 100n}.${String(value % 100n).padStart(2, "0")}`;
}

export async function getPartnerWithdrawalReceiptCsv(actor: VerifiedPlatformActor, withdrawalId: string) {
  const parsed = z.uuid().safeParse(withdrawalId);
  if (!parsed.success) throw new PartnerFinancialError("Paid withdrawal receipt not found.", 404, "NOT_FOUND");
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    const [row] = await tx.$queryRaw<Array<{
      request_reference: string; amount_minor: string; currency: string; paid_at: Date | null;
      settlement_reference: string | null; payment_destination_snapshot: unknown;
    }>>`SELECT request_reference, amount_minor, currency, paid_at, settlement_reference, payment_destination_snapshot
      FROM partner_withdrawal_requests WHERE id = ${parsed.data}::uuid
        AND partner_user_id = ${actor.userId}::uuid AND status = 'PAID'`;
    if (!row) throw new PartnerFinancialError("A receipt is available after payout confirmation.", 404, "NOT_FOUND");
    const destination = adminDestination(row.payment_destination_snapshot);
    return [
      ["Sales Partner payout receipt"].map(csvCell).join(","),
      ["Request reference", row.request_reference].map(csvCell).join(","),
      ["Paid at", row.paid_at].map(csvCell).join(","),
      ["Amount", `${row.currency} ${rupeesForCsv(BigInt(row.amount_minor))}`].map(csvCell).join(","),
      ["Transfer reference", row.settlement_reference].map(csvCell).join(","),
      ["Beneficiary", destination.beneficiaryName].map(csvCell).join(","),
      ["Destination type", destination.methodType].map(csvCell).join(","),
      ["Destination last four", destination.accountLast4].map(csvCell).join(","),
      ["This receipt reflects an Admin-confirmed payout record."].map(csvCell).join(","),
    ].join("\r\n");
  });
}

export async function getAdminPartnerFinancialSummary(actor: VerifiedPlatformActor) {
  return platformTx(actor, async (tx) => {
    await requireAdmin(tx, actor);
    const [totals] = await tx.$queryRaw<Array<Record<string, string>>>`
      SELECT
        COALESCE((SELECT sum(commission_minor::numeric) FROM sales_partner_commission_events WHERE kind IN ('FIRST_COLLECTION','RENEWAL_COLLECTION')), 0)::text AS earned_minor,
        COALESCE((SELECT sum(commission_minor::numeric) FROM sales_partner_commission_events WHERE kind = 'REFUND_ADJUSTMENT'), 0)::text AS reversed_minor,
        COALESCE((SELECT sum(amount_minor::numeric) FROM partner_withdrawal_requests WHERE status = 'PAID'), 0)::text AS paid_minor,
        COALESCE((SELECT sum(amount_minor::numeric) FROM partner_bonus_grants), 0)::text AS bonus_minor,
        COALESCE((SELECT sum(amount_minor::numeric) FROM partner_withdrawal_requests WHERE status IN ('REQUESTED','UNDER_REVIEW','APPROVED','PROCESSING','RECONCILIATION_REQUIRED')), 0)::text AS requested_minor,
        COALESCE((SELECT count(*) FROM partner_withdrawal_requests WHERE status IN ('REQUESTED','UNDER_REVIEW','APPROVED','PROCESSING','RECONCILIATION_REQUIRED')), 0)::text AS open_count,
        COALESCE((SELECT count(*) FROM sales_partner_profiles WHERE status = 'ACTIVE'), 0)::text AS active_partners`;
    const ledger = await tx.$queryRaw<Array<{ account_code: string; total_minor: string }>>`
      SELECT a.account_code, COALESCE(sum(e.credit_minor::numeric - e.debit_minor::numeric), 0)::text AS total_minor
      FROM financial_ledger_entries e JOIN financial_ledger_accounts a ON a.id = e.account_id
      WHERE a.account_code IN ('PARTNER_PENDING','PARTNER_AVAILABLE','PARTNER_RESERVED','PARTNER_RECOVERABLE') GROUP BY a.account_code`;
    return { ...totals, balances: Object.fromEntries(ledger.map((row) => [row.account_code, row.total_minor])) };
  });
}

export async function listPartnerPayoutBatches(actor: VerifiedPlatformActor) {
  return platformTx(actor, async (tx) => {
    await requireAdmin(tx, actor);
    return tx.$queryRaw<Array<Record<string, unknown>>>`SELECT batch.id, batch.batch_reference,
      batch.payout_month, batch.payout_date, batch.status, batch.total_amount_minor, batch.item_count,
      batch.created_at, batch.approved_at, batch.approved_by,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('id', item.id, 'withdrawalId', item.withdrawal_id,
        'amountMinor', item.amount_minor, 'status', item.status, 'exclusionReason', item.exclusion_reason)
        ORDER BY item.created_at) FROM partner_payout_batch_items item WHERE item.batch_id = batch.id), '[]'::jsonb) AS items
      FROM partner_payout_batches batch ORDER BY batch.payout_month DESC LIMIT 36`;
  });
}

export async function createPartnerPayoutBatch(actor: VerifiedPlatformActor, rawInput: unknown) {
  const input = z.object({ payoutMonth: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) }).strict().safeParse(rawInput);
  if (!input.success) throw new PartnerFinancialError("Choose a valid payout month.", 400, "INVALID_INPUT");
  const [year, month] = input.data.payoutMonth.split("-").map(Number);
  const monthStart = `${input.data.payoutMonth}-01`;
  const monthStartDate = new Date(`${monthStart}T00:00:00.000Z`);
  if (monthStartDate.getUTCFullYear() !== year || monthStartDate.getUTCMonth() + 1 !== month) throw new PartnerFinancialError("Choose a valid payout month.", 400, "INVALID_INPUT");
  return platformTx(actor, async (tx) => {
    await requireAdmin(tx, actor);
    await tx.$queryRaw`SELECT 1 AS acquired FROM pg_advisory_xact_lock(hashtextextended(${`partner-payout-month:${input.data.payoutMonth}`}, 0))`;
    const [existingBatch] = await tx.$queryRaw<Array<{ id: string; batch_reference: string; payout_date: Date; status: string; total_amount_minor: string; item_count: number }>>`
      SELECT id, batch_reference, payout_date, status, total_amount_minor, item_count FROM partner_payout_batches WHERE payout_month = ${monthStart}::date`;
    if (existingBatch) return { id: existingBatch.id, reference: existingBatch.batch_reference, payoutMonth: input.data.payoutMonth,
      payoutDate: existingBatch.payout_date.toISOString().slice(0, 10), status: existingBatch.status,
      itemCount: existingBatch.item_count, totalAmountMinor: existingBatch.total_amount_minor, duplicate: true };
    const [policy] = await tx.$queryRaw<Array<{ payout_day_of_month: number }>>`SELECT payout_day_of_month
      FROM sales_partner_commission_policy_versions WHERE effective_at <= ${monthStart}::date
      ORDER BY effective_at DESC, version DESC LIMIT 1`;
    const payoutDate = `${input.data.payoutMonth}-${String(policy?.payout_day_of_month ?? 7).padStart(2, "0")}`;
    const id = randomUUID();
    const reference = `ARC-PB-${input.data.payoutMonth.replace("-", "")}-${randomBytes(3).toString("hex").toUpperCase()}`;
    await tx.$executeRaw`INSERT INTO partner_payout_batches
      (id, batch_reference, payout_month, payout_date, created_by)
      VALUES (${id}::uuid, ${reference}, ${monthStart}::date, ${payoutDate}::date, ${actor.platformMembershipId!}::uuid)`;
    const requests = await tx.$queryRaw<Array<{ id: string; amount_minor: string }>>`
      SELECT w.id, w.amount_minor FROM partner_withdrawal_requests w
      WHERE w.status = 'APPROVED' AND w.approved_at < (${monthStart}::date + interval '1 month')
        AND NOT EXISTS (SELECT 1 FROM partner_payout_batch_items existing
          WHERE existing.withdrawal_id = w.id AND existing.status IN ('INCLUDED','PROCESSING'))
      ORDER BY w.approved_at, w.id FOR UPDATE SKIP LOCKED`;
    let total = 0n;
    for (const request of requests) {
      await tx.$executeRaw`INSERT INTO partner_payout_batch_items (batch_id, withdrawal_id, amount_minor)
        VALUES (${id}::uuid, ${request.id}::uuid, ${request.amount_minor})`;
      total += BigInt(request.amount_minor);
    }
    await tx.$executeRaw`UPDATE partner_payout_batches SET total_amount_minor = ${total.toString()},
      item_count = ${requests.length}, updated_at = CURRENT_TIMESTAMP WHERE id = ${id}::uuid`;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "sales.partner_payout_batch.created", entityType: "PartnerPayoutBatch", entityId: id,
      metadata: { reference, payoutMonth: input.data.payoutMonth, payoutDate, itemCount: requests.length, totalAmountMinor: total.toString() },
    });
    return { id, reference, payoutMonth: input.data.payoutMonth, payoutDate, status: "DRAFT", itemCount: requests.length, totalAmountMinor: total.toString() };
  });
}

export async function updatePartnerPayoutBatch(actor: VerifiedPlatformActor, batchId: string, rawInput: unknown) {
  const id = z.uuid().safeParse(batchId);
  const input = z.object({ action: z.enum(["APPROVE", "CANCEL"]), reason: z.string().trim().min(5).max(500).optional() }).strict().safeParse(rawInput);
  if (!id.success || !input.success) throw new PartnerFinancialError(input.success ? "Payout batch not found." : input.error.issues[0]?.message ?? "Choose a valid batch action.", 400, "INVALID_INPUT");
  return platformTx(actor, async (tx) => {
    await requireAdmin(tx, actor);
    const [batch] = await tx.$queryRaw<Array<{ id: string; status: string; created_by: string }>>`
      SELECT id, status, created_by FROM partner_payout_batches WHERE id = ${id.data}::uuid FOR UPDATE`;
    if (!batch) throw new PartnerFinancialError("Payout batch not found.", 404, "NOT_FOUND");
    if (batch.status !== "DRAFT") throw new PartnerFinancialError("Only draft batches can be approved or cancelled.", 409, "INVALID_STATUS");
    if (input.data.action === "APPROVE") {
      if (batch.created_by === actor.platformMembershipId) throw new PartnerFinancialError("A different Admin must approve this payout batch.", 403, "INDEPENDENT_PAYOUT_CONTROL");
      await tx.$executeRaw`UPDATE partner_payout_batches SET status = 'APPROVED', approved_by = ${actor.platformMembershipId!}::uuid,
        approved_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ${id.data}::uuid`;
    } else {
      if (!input.data.reason) throw new PartnerFinancialError("A cancellation reason is required.", 400, "REASON_REQUIRED");
      await tx.$executeRaw`UPDATE partner_payout_batch_items SET status = 'EXCLUDED', exclusion_reason = ${input.data.reason}, updated_at = CURRENT_TIMESTAMP
        WHERE batch_id = ${id.data}::uuid AND status = 'INCLUDED'`;
      await tx.$executeRaw`UPDATE partner_payout_batches SET status = 'CANCELLED', total_amount_minor = '0', item_count = 0,
        updated_at = CURRENT_TIMESTAMP WHERE id = ${id.data}::uuid`;
    }
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: `sales.partner_payout_batch.${input.data.action.toLowerCase()}`, entityType: "PartnerPayoutBatch", entityId: id.data,
      metadata: { reason: input.data.reason ?? null },
    });
    return { id: id.data, status: input.data.action === "APPROVE" ? "APPROVED" : "CANCELLED" };
  });
}

export async function excludePartnerPayoutBatchItem(actor: VerifiedPlatformActor, batchId: string, itemId: string, rawInput: unknown) {
  const batchUuid = z.uuid().safeParse(batchId); const itemUuid = z.uuid().safeParse(itemId);
  const input = z.object({ reason: z.string().trim().min(5).max(500) }).strict().safeParse(rawInput);
  if (!batchUuid.success || !itemUuid.success || !input.success) throw new PartnerFinancialError("A valid batch item and exclusion reason are required.", 400, "INVALID_INPUT");
  return platformTx(actor, async (tx) => {
    await requireAdmin(tx, actor);
    const [batch] = await tx.$queryRaw<Array<{ status: string }>>`SELECT status FROM partner_payout_batches WHERE id = ${batchUuid.data}::uuid FOR UPDATE`;
    const [item] = await tx.$queryRaw<Array<{ id: string; amount_minor: string; status: string }>>`SELECT id, amount_minor, status FROM partner_payout_batch_items
      WHERE id = ${itemUuid.data}::uuid AND batch_id = ${batchUuid.data}::uuid FOR UPDATE`;
    if (!batch || !item) throw new PartnerFinancialError("Payout batch item not found.", 404, "NOT_FOUND");
    if (batch.status !== "DRAFT" || item.status !== "INCLUDED") throw new PartnerFinancialError("Only included items in a draft batch can be excluded.", 409, "INVALID_STATUS");
    await tx.$executeRaw`UPDATE partner_payout_batch_items SET status = 'EXCLUDED', exclusion_reason = ${input.data.reason}, updated_at = CURRENT_TIMESTAMP WHERE id = ${itemUuid.data}::uuid`;
    await tx.$executeRaw`UPDATE partner_payout_batches SET total_amount_minor = (total_amount_minor::numeric - ${item.amount_minor}::numeric)::text,
      item_count = greatest(item_count - 1, 0), updated_at = CURRENT_TIMESTAMP WHERE id = ${batchUuid.data}::uuid`;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "sales.partner_payout_batch.item_excluded", entityType: "PartnerPayoutBatchItem", entityId: itemUuid.data,
      metadata: { batchId: batchUuid.data, amountMinor: item.amount_minor, reason: input.data.reason },
    });
    return { batchId: batchUuid.data, itemId: itemUuid.data, status: "EXCLUDED" };
  });
}

export async function getPartnerPayoutBatchInstructionsCsv(actor: VerifiedPlatformActor, batchId: string) {
  const id = z.uuid().safeParse(batchId);
  if (!id.success) throw new PartnerFinancialError("Payout batch not found.", 404, "NOT_FOUND");
  return platformTx(actor, async (tx) => {
    await requireAdmin(tx, actor);
    const [batch] = await tx.$queryRaw<Array<{ batch_reference: string; status: string }>>`
      SELECT batch_reference, status FROM partner_payout_batches WHERE id = ${id.data}::uuid`;
    if (!batch || ["DRAFT", "CANCELLED"].includes(batch.status)) throw new PartnerFinancialError("Approve the payout batch before exporting transfer instructions.", 409, "BATCH_NOT_APPROVED");
    const rows = await tx.$queryRaw<Array<Record<string, unknown>>>`
      SELECT item.id, item.amount_minor, item.status, w.request_reference, p.partner_id, u.display_name,
        w.payment_destination_snapshot
      FROM partner_payout_batch_items item JOIN partner_withdrawal_requests w ON w.id = item.withdrawal_id
      JOIN users u ON u.id = w.partner_user_id LEFT JOIN sales_partner_profiles p ON p.user_id = w.partner_user_id
      WHERE item.batch_id = ${id.data}::uuid AND item.status IN ('INCLUDED','PROCESSING') ORDER BY p.partner_id, w.request_reference`;
    const lines = [["Batch reference", "Withdrawal reference", "Partner ID", "Partner name", "Amount INR", "Method", "Beneficiary", "Destination", "Bank", "IFSC"].map(csvCell).join(",")];
    for (const row of rows) {
      const destination = adminDestination(row.payment_destination_snapshot);
      lines.push([batch.batch_reference, row.request_reference, row.partner_id, row.display_name,
        rupeesForCsv(BigInt(String(row.amount_minor))), destination.methodType, destination.beneficiaryName,
        destination.destination, destination.bankName, destination.ifsc].map(csvCell).join(","));
    }
    return lines.join("\r\n");
  });
}

export async function listPartnerBonuses(actor: VerifiedPlatformActor) {
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    const [grants, programs] = await Promise.all([
      tx.$queryRaw<Array<Record<string, unknown>>>`SELECT g.id, g.amount_minor,
      g.reason, g.created_at, program.name AS program_name, program.description AS program_description
      FROM partner_bonus_grants g LEFT JOIN partner_bonus_programs program ON program.id = g.program_id
      WHERE g.partner_user_id = ${actor.userId}::uuid ORDER BY g.created_at DESC LIMIT 200`,
      tx.$queryRaw<Array<Record<string, unknown>>>`SELECT program.id, program.name, program.description,
        program.target_count, program.starts_at, program.ends_at, program.amount_minor,
        COALESCE(progress.school_count, 0)::text AS progress_count,
        bonus_grant.id AS grant_id, bonus_grant.created_at AS granted_at
        FROM partner_bonus_programs program
        LEFT JOIN LATERAL (
          SELECT count(*) AS school_count FROM sales_partner_school_attributions attribution
          WHERE attribution.partner_user_id = ${actor.userId}::uuid
            AND attribution.attributed_at::date >= program.starts_at
            AND attribution.attributed_at::date <= LEAST(CURRENT_DATE, COALESCE(program.ends_at, CURRENT_DATE))
        ) progress ON true
        LEFT JOIN partner_bonus_grants bonus_grant ON bonus_grant.program_id = program.id AND bonus_grant.partner_user_id = ${actor.userId}::uuid
        WHERE program.active AND program.target_count IS NOT NULL AND program.starts_at <= CURRENT_DATE
          AND (program.ends_at IS NULL OR program.ends_at >= program.starts_at)
        ORDER BY program.starts_at DESC, program.id LIMIT 100`,
    ]);
    return { grants, programs };
  });
}

export async function grantPartnerBonus(actor: VerifiedPlatformActor, rawInput: unknown) {
  const input = z.object({
    partnerUserId: z.uuid(), amountMinor: z.string().regex(/^[1-9][0-9]{0,18}$/),
    reason: z.string().trim().min(5).max(500), idempotencyKey: z.string().trim().min(12).max(180),
    programId: z.uuid().nullable().optional(),
  }).strict().safeParse(rawInput);
  if (!input.success) throw new PartnerFinancialError(input.error.issues[0]?.message ?? "Enter a valid partner bonus.", 400, "INVALID_INPUT");
  assertMinor(input.data.amountMinor);
  return platformTx(actor, async (tx) => {
    await requireAdmin(tx, actor);
    await tx.$queryRaw`SELECT 1 AS acquired FROM pg_advisory_xact_lock(hashtextextended(${`partner-bonus:${input.data.idempotencyKey}`}, 0))`;
    const [partner] = await tx.$queryRaw<Array<{ user_id: string; status: string }>>`
      SELECT user_id, status FROM sales_partner_profiles WHERE user_id = ${input.data.partnerUserId}::uuid FOR SHARE`;
    if (!partner) throw new PartnerFinancialError("Sales Partner not found.", 404, "NOT_FOUND");
    const [existing] = await tx.$queryRaw<Array<{ id: string; amount_minor: string; partner_user_id: string }>>`
      SELECT id, amount_minor, partner_user_id FROM partner_bonus_grants WHERE idempotency_key = ${input.data.idempotencyKey}`;
    if (existing) {
      if (existing.partner_user_id !== input.data.partnerUserId || existing.amount_minor !== input.data.amountMinor) throw new PartnerFinancialError("This bonus idempotency key was already used for another grant.", 409, "IDEMPOTENCY_CONFLICT");
      return { id: existing.id, duplicate: true };
    }
    if (input.data.programId) {
      await tx.$queryRaw`SELECT 1 AS acquired FROM pg_advisory_xact_lock(hashtextextended(${`partner-bonus-program:${input.data.programId}:${input.data.partnerUserId}`}, 0))`;
      const [existingProgramGrant] = await tx.$queryRaw<Array<{ id: string; amount_minor: string }>>`
        SELECT id, amount_minor FROM partner_bonus_grants
        WHERE program_id = ${input.data.programId}::uuid AND partner_user_id = ${input.data.partnerUserId}::uuid`;
      if (existingProgramGrant) {
        if (existingProgramGrant.amount_minor !== input.data.amountMinor) throw new PartnerFinancialError("This target program has already been granted with another amount.", 409, "BONUS_ALREADY_GRANTED");
        return { id: existingProgramGrant.id, duplicate: true };
      }
      const [program] = await tx.$queryRaw<Array<{ id: string; active: boolean; amount_minor: string; maximum_reward_minor: string | null; starts_at: Date; ends_at: Date | null }>>`
        SELECT id, active, amount_minor, maximum_reward_minor, starts_at, ends_at FROM partner_bonus_programs WHERE id = ${input.data.programId}::uuid FOR SHARE`;
      const today = new Date().toISOString().slice(0, 10);
      if (!program || !program.active || program.starts_at.toISOString().slice(0, 10) > today || (program.ends_at && program.ends_at.toISOString().slice(0, 10) < today)) throw new PartnerFinancialError("This bonus program is not active for the current date.", 409, "BONUS_PROGRAM_INACTIVE");
      if (program.amount_minor !== input.data.amountMinor || (program.maximum_reward_minor && BigInt(input.data.amountMinor) > BigInt(program.maximum_reward_minor))) throw new PartnerFinancialError("Bonus amount does not match the configured program.", 400, "BONUS_AMOUNT_MISMATCH");
    }
    const id = randomUUID();
    const ledger = await postPartnerFinancialLedgerTransaction(tx, {
      idempotencyKey: `partner-bonus:${input.data.idempotencyKey}`, transactionType: "BONUS_CREDIT",
      partnerUserId: input.data.partnerUserId, sourceReference: id,
      metadata: { reason: input.data.reason, programId: input.data.programId ?? null },
      entries: [
        { accountCode: "BONUS_EXPENSE", debitMinor: BigInt(input.data.amountMinor) },
        { accountCode: "PARTNER_AVAILABLE", partnerUserId: input.data.partnerUserId, creditMinor: BigInt(input.data.amountMinor) },
      ],
    });
    await tx.$executeRaw`INSERT INTO partner_bonus_grants
      (id, partner_user_id, program_id, amount_minor, reason, idempotency_key, ledger_transaction_id, granted_by)
      VALUES (${id}::uuid, ${input.data.partnerUserId}::uuid, ${input.data.programId ?? null}::uuid,
        ${input.data.amountMinor}, ${input.data.reason}, ${input.data.idempotencyKey}, ${ledger.id}::uuid, ${actor.platformMembershipId!}::uuid)`;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "sales.partner_bonus.granted", entityType: "PartnerBonusGrant", entityId: id,
      metadata: { partnerUserId: input.data.partnerUserId, amountMinor: input.data.amountMinor, reason: input.data.reason, programId: input.data.programId ?? null },
    });
    return { id, partnerUserId: input.data.partnerUserId, amountMinor: input.data.amountMinor, duplicate: false };
  });
}

export async function listAdminPartnerBonusPrograms(actor: VerifiedPlatformActor) {
  return platformTx(actor, async (tx) => {
    await requireAdmin(tx, actor);
    return tx.$queryRaw<Array<Record<string, unknown>>>`SELECT id, name, description, target_count,
      amount_minor, maximum_reward_minor, starts_at, ends_at, active, approval_required, created_at,
      (SELECT count(*)::text FROM partner_bonus_grants g WHERE g.program_id = program.id) AS grant_count,
      COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'partnerUserId', qualified.user_id, 'partnerId', qualified.partner_id,
          'displayName', qualified.display_name, 'progressCount', qualified.progress_count
        ) ORDER BY qualified.progress_count DESC, qualified.partner_id)
        FROM (
          SELECT profile.user_id, profile.partner_id, account.display_name, count(*)::integer AS progress_count
          FROM sales_partner_school_attributions attribution
          JOIN sales_partner_profiles profile ON profile.user_id = attribution.partner_user_id
          JOIN users account ON account.id = profile.user_id
          WHERE program.active AND program.approval_required AND program.target_count IS NOT NULL
            AND program.starts_at <= CURRENT_DATE AND attribution.attributed_at::date >= program.starts_at
            AND attribution.attributed_at::date <= LEAST(CURRENT_DATE, COALESCE(program.ends_at, CURRENT_DATE))
            AND profile.status = 'ACTIVE'
            AND NOT EXISTS (SELECT 1 FROM partner_bonus_grants awarded
              WHERE awarded.program_id = program.id AND awarded.partner_user_id = profile.user_id)
          GROUP BY profile.user_id, profile.partner_id, account.display_name
          HAVING count(*) >= COALESCE(program.target_count, 2147483647)
        ) qualified
      ), '[]'::jsonb) AS pending_eligible_partners
      FROM partner_bonus_programs program ORDER BY created_at DESC LIMIT 100`;
  });
}

export async function createPartnerBonusProgram(actor: VerifiedPlatformActor, rawInput: unknown) {
  const input = z.object({
    name: z.string().trim().min(3).max(160), description: z.string().trim().min(5).max(1000),
    targetCount: z.coerce.number().int().positive().max(1_000_000).nullable().optional(),
    amountMinor: z.string().regex(/^[1-9][0-9]{0,18}$/),
    maximumRewardMinor: z.string().regex(/^[1-9][0-9]{0,18}$/).nullable().optional(),
    startsAt: z.iso.date(), endsAt: z.iso.date().nullable().optional(), active: z.boolean().default(false),
    approvalRequired: z.boolean().default(true), reason: z.string().trim().min(5).max(500),
  }).strict().safeParse(rawInput);
  if (!input.success) throw new PartnerFinancialError(input.error.issues[0]?.message ?? "Enter a valid bonus program.", 400, "INVALID_INPUT");
  assertMinor(input.data.amountMinor);
  if (input.data.maximumRewardMinor) assertMinor(input.data.maximumRewardMinor);
  if (input.data.maximumRewardMinor && BigInt(input.data.maximumRewardMinor) < BigInt(input.data.amountMinor)) throw new PartnerFinancialError("Maximum reward cannot be less than the reward amount.", 400, "INVALID_AMOUNT");
  if (input.data.endsAt && input.data.endsAt < input.data.startsAt) throw new PartnerFinancialError("Bonus program end date must follow its start date.", 400, "INVALID_DATE_RANGE");
  return platformTx(actor, async (tx) => {
    await requireAdmin(tx, actor);
    const id = randomUUID();
    await tx.$executeRaw`INSERT INTO partner_bonus_programs
      (id, name, description, target_count, amount_minor, maximum_reward_minor, starts_at, ends_at, active, approval_required, created_by, updated_by)
      VALUES (${id}::uuid, ${input.data.name}, ${input.data.description}, ${input.data.targetCount ?? null},
        ${input.data.amountMinor}, ${input.data.maximumRewardMinor ?? null}, ${input.data.startsAt}::date,
        ${input.data.endsAt ?? null}::date, ${input.data.active}, ${input.data.approvalRequired},
        ${actor.platformMembershipId!}::uuid, ${actor.platformMembershipId!}::uuid)`;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "sales.partner_bonus_program.created", entityType: "PartnerBonusProgram", entityId: id,
      metadata: { name: input.data.name, active: input.data.active, amountMinor: input.data.amountMinor, reason: input.data.reason },
    });
    return { id, active: input.data.active };
  });
}

export async function setPartnerBonusProgramActive(actor: VerifiedPlatformActor, programId: string, rawInput: unknown) {
  const id = z.uuid().safeParse(programId);
  const input = z.object({ active: z.boolean(), reason: z.string().trim().min(5).max(500) }).strict().safeParse(rawInput);
  if (!id.success || !input.success) throw new PartnerFinancialError(input.success ? "Bonus program not found." : input.error.issues[0]?.message ?? "Enter a valid program status.", 400, "INVALID_INPUT");
  return platformTx(actor, async (tx) => {
    await requireAdmin(tx, actor);
    const count = await tx.$executeRaw`UPDATE partner_bonus_programs SET active = ${input.data.active},
      updated_by = ${actor.platformMembershipId!}::uuid, updated_at = CURRENT_TIMESTAMP WHERE id = ${id.data}::uuid`;
    if (!count) throw new PartnerFinancialError("Bonus program not found.", 404, "NOT_FOUND");
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "sales.partner_bonus_program.activation_changed", entityType: "PartnerBonusProgram", entityId: id.data,
      metadata: { active: input.data.active, reason: input.data.reason },
    });
    return { id: id.data, active: input.data.active };
  });
}

const disputeCategories = ["MISSING_COMMISSION", "INCORRECT_COMMISSION", "SCHOOL_ATTRIBUTION", "MISSING_RENEWAL", "WITHDRAWAL_DELAY", "INCORRECT_DEDUCTION", "PAYMENT_FAILURE", "REFUND_ADJUSTMENT", "OTHER"] as const;

export async function createPartnerFinancialDispute(actor: VerifiedPlatformActor, rawInput: unknown) {
  const input = z.object({
    category: z.enum(disputeCategories), subject: z.string().trim().min(5).max(180),
    description: z.string().trim().min(20).max(4000), relatedLedgerTransactionId: z.uuid().nullable().optional(),
  }).strict().safeParse(rawInput);
  if (!input.success) throw new PartnerFinancialError(input.error.issues[0]?.message ?? "Enter a valid financial dispute.", 400, "INVALID_INPUT");
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    if (input.data.relatedLedgerTransactionId) {
      const [transaction] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM financial_ledger_transactions
        WHERE id = ${input.data.relatedLedgerTransactionId}::uuid AND partner_user_id = ${actor.userId}::uuid`;
      if (!transaction) throw new PartnerFinancialError("Related transaction not found.", 404, "NOT_FOUND");
    }
    const id = randomUUID();
    const ticket = `ARC-FD-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomBytes(4).toString("hex").toUpperCase()}`;
    await tx.$executeRaw`INSERT INTO partner_financial_disputes
      (id, ticket_reference, partner_user_id, related_ledger_transaction_id, category, subject, description)
      VALUES (${id}::uuid, ${ticket}, ${actor.userId}::uuid, ${input.data.relatedLedgerTransactionId ?? null}::uuid,
        ${input.data.category}, ${input.data.subject}, ${input.data.description})`;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "sales.partner_financial_dispute.created", entityType: "PartnerFinancialDispute", entityId: id,
      metadata: { ticketReference: ticket, category: input.data.category, relatedLedgerTransactionId: input.data.relatedLedgerTransactionId ?? null },
    });
    return { id, ticketReference: ticket, status: "OPEN" };
  });
}

export async function listPartnerFinancialDisputes(actor: VerifiedPlatformActor) {
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    return tx.$queryRaw<Array<Record<string, unknown>>>`SELECT d.id, d.ticket_reference, d.category, d.subject,
      d.description, d.status, d.resolution, d.adjustment_amount_minor, d.related_ledger_transaction_id, d.created_at, d.updated_at,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('id', m.id, 'body', m.body, 'createdAt', m.created_at)
        ORDER BY m.created_at) FROM partner_financial_dispute_messages m
        WHERE m.dispute_id = d.id AND m.visibility = 'PUBLIC'), '[]'::jsonb) AS messages
      FROM partner_financial_disputes d WHERE d.partner_user_id = ${actor.userId}::uuid
      ORDER BY d.updated_at DESC LIMIT 100`;
  });
}

export async function replyToPartnerFinancialDispute(actor: VerifiedPlatformActor, disputeId: string, rawInput: unknown) {
  const id = z.uuid().safeParse(disputeId);
  const input = z.object({ message: z.string().trim().min(2).max(4000) }).strict().safeParse(rawInput);
  if (!id.success || !input.success) throw new PartnerFinancialError(input.success ? "Dispute not found." : input.error.issues[0]?.message ?? "Enter a valid reply.", 400, "INVALID_INPUT");
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    const [dispute] = await tx.$queryRaw<Array<{ id: string; status: string; ticket_reference: string }>>`
      SELECT id, status, ticket_reference FROM partner_financial_disputes WHERE id = ${id.data}::uuid AND partner_user_id = ${actor.userId}::uuid FOR UPDATE`;
    if (!dispute) throw new PartnerFinancialError("Dispute not found.", 404, "NOT_FOUND");
    if (["RESOLVED", "REJECTED", "CLOSED"].includes(dispute.status)) throw new PartnerFinancialError("This dispute is closed.", 409, "INVALID_STATUS");
    const messageId = randomUUID();
    await tx.$executeRaw`INSERT INTO partner_financial_dispute_messages (id, dispute_id, author_user_id, visibility, body)
      VALUES (${messageId}::uuid, ${id.data}::uuid, ${actor.userId}::uuid, 'PUBLIC', ${input.data.message})`;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "sales.partner_financial_dispute.replied", entityType: "PartnerFinancialDispute", entityId: id.data,
      metadata: { ticketReference: dispute.ticket_reference },
    });
    return { id: id.data, messageId, status: dispute.status };
  });
}

export async function listAdminPartnerFinancialDisputes(actor: VerifiedPlatformActor) {
  return platformTx(actor, async (tx) => {
    await requireAdmin(tx, actor);
    return tx.$queryRaw<Array<Record<string, unknown>>>`SELECT d.id, d.ticket_reference, d.partner_user_id,
      u.display_name AS partner_name, p.partner_id, d.related_ledger_transaction_id, d.category,
      d.subject, d.description, d.status, d.resolution, d.adjustment_amount_minor,
      d.adjustment_proposed_by, d.adjustment_approved_by, d.adjustment_ledger_transaction_id, d.created_at, d.updated_at,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('id', m.id, 'authorUserId', m.author_user_id,
        'visibility', m.visibility, 'body', m.body, 'createdAt', m.created_at) ORDER BY m.created_at)
        FROM partner_financial_dispute_messages m WHERE m.dispute_id = d.id), '[]'::jsonb) AS messages
      FROM partner_financial_disputes d JOIN users u ON u.id = d.partner_user_id
      LEFT JOIN sales_partner_profiles p ON p.user_id = d.partner_user_id
      ORDER BY CASE d.status WHEN 'OPEN' THEN 0 WHEN 'WAITING_FOR_ADMIN' THEN 1 ELSE 2 END, d.created_at DESC LIMIT 250`;
  });
}

export async function updateAdminPartnerFinancialDispute(actor: VerifiedPlatformActor, disputeId: string, rawInput: unknown) {
  const id = z.uuid().safeParse(disputeId);
  const input = z.object({ action: z.enum(["REQUEST_INFO", "RESOLVE", "APPROVE_ADJUSTMENT", "REJECT", "CLOSE"]), message: z.string().trim().min(2).max(4000).optional(), resolution: z.string().trim().min(5).max(1000).optional(), adjustmentAmountMinor: z.string().regex(/^[1-9][0-9]{0,18}$/).optional() }).strict().safeParse(rawInput);
  if (!id.success || !input.success) throw new PartnerFinancialError(input.success ? "Dispute not found." : input.error.issues[0]?.message ?? "Enter a valid dispute decision.", 400, "INVALID_INPUT");
  if (input.data.adjustmentAmountMinor) assertMinor(input.data.adjustmentAmountMinor);
  if (input.data.adjustmentAmountMinor && input.data.action !== "RESOLVE") throw new PartnerFinancialError("Only a resolution can propose a financial adjustment.", 400, "INVALID_INPUT");
  return platformTx(actor, async (tx) => {
    await requireAdmin(tx, actor);
    const [dispute] = await tx.$queryRaw<Array<{ id: string; status: string; ticket_reference: string; partner_user_id: string; adjustment_amount_minor: string | null; adjustment_proposed_by: string | null; resolution: string | null }>>`
      SELECT id, status, ticket_reference, partner_user_id, adjustment_amount_minor, adjustment_proposed_by, resolution
      FROM partner_financial_disputes WHERE id = ${id.data}::uuid FOR UPDATE`;
    if (!dispute) throw new PartnerFinancialError("Dispute not found.", 404, "NOT_FOUND");
    if (["RESOLVED", "REJECTED", "CLOSED"].includes(dispute.status)) throw new PartnerFinancialError("This dispute is already closed.", 409, "INVALID_STATUS");
    if (input.data.action === "APPROVE_ADJUSTMENT") {
      if (dispute.status !== "ADJUSTMENT_PENDING_APPROVAL" || !dispute.adjustment_amount_minor || !dispute.adjustment_proposed_by) {
        throw new PartnerFinancialError("This dispute has no financial adjustment waiting for approval.", 409, "INVALID_STATUS");
      }
      if (dispute.adjustment_proposed_by === actor.platformMembershipId) throw new PartnerFinancialError("A different Admin must approve the proposed ledger adjustment.", 403, "INDEPENDENT_PAYOUT_CONTROL");
      if (!input.data.resolution) throw new PartnerFinancialError("Add an approval note before posting the adjustment.", 400, "RESOLUTION_REQUIRED");
      const amount = BigInt(dispute.adjustment_amount_minor);
      const ledger = await postPartnerFinancialLedgerTransaction(tx, {
        idempotencyKey: `partner-dispute-resolution:${id.data}`, transactionType: "MANUAL_CREDIT",
        partnerUserId: dispute.partner_user_id, sourceReference: dispute.ticket_reference,
        createdByMembershipId: actor.platformMembershipId!,
        metadata: { disputeId: id.data, adjustmentAmountMinor: dispute.adjustment_amount_minor, resolution: input.data.resolution },
        entries: [
          { accountCode: "PARTNER_ADJUSTMENT", partnerUserId: dispute.partner_user_id, debitMinor: amount },
          { accountCode: "PARTNER_AVAILABLE", partnerUserId: dispute.partner_user_id, creditMinor: amount },
        ],
      });
      await tx.$executeRaw`UPDATE partner_financial_disputes SET status = 'RESOLVED',
        resolution = ${input.data.resolution}, resolved_by = ${actor.platformMembershipId!}::uuid,
        resolved_at = CURRENT_TIMESTAMP, adjustment_approved_by = ${actor.platformMembershipId!}::uuid,
        adjustment_ledger_transaction_id = ${ledger.id}::uuid, updated_at = CURRENT_TIMESTAMP WHERE id = ${id.data}::uuid`;
      await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
        action: "sales.partner_financial_dispute.adjustment_approved", entityType: "PartnerFinancialDispute", entityId: id.data,
        metadata: { ticketReference: dispute.ticket_reference, partnerUserId: dispute.partner_user_id,
          amountMinor: dispute.adjustment_amount_minor, ledgerTransactionId: ledger.id, proposedBy: dispute.adjustment_proposed_by },
      });
      return { id: id.data, status: "RESOLVED", adjustmentLedgerTransactionId: ledger.id };
    }
    const status = input.data.action === "REQUEST_INFO" ? "WAITING_FOR_PARTNER"
      : input.data.action === "RESOLVE" && input.data.adjustmentAmountMinor ? "ADJUSTMENT_PENDING_APPROVAL"
        : input.data.action === "RESOLVE" ? "RESOLVED" : input.data.action === "REJECT" ? "REJECTED" : "CLOSED";
    if (status === "WAITING_FOR_PARTNER" && !input.data.message) throw new PartnerFinancialError("Add a public question for the partner.", 400, "MESSAGE_REQUIRED");
    if (["ADJUSTMENT_PENDING_APPROVAL", "RESOLVED", "REJECTED", "CLOSED"].includes(status) && !input.data.resolution) throw new PartnerFinancialError("A resolution reason is required.", 400, "RESOLUTION_REQUIRED");
    if (input.data.message) await tx.$executeRaw`INSERT INTO partner_financial_dispute_messages
      (dispute_id, author_user_id, visibility, body) VALUES (${id.data}::uuid, ${actor.userId}::uuid, 'PUBLIC', ${input.data.message})`;
    await tx.$executeRaw`UPDATE partner_financial_disputes SET status = ${status},
      resolution = ${input.data.resolution ?? null},
      adjustment_amount_minor = CASE WHEN ${status === "ADJUSTMENT_PENDING_APPROVAL"} THEN ${input.data.adjustmentAmountMinor ?? null} ELSE adjustment_amount_minor END,
      adjustment_proposed_by = CASE WHEN ${status === "ADJUSTMENT_PENDING_APPROVAL"} THEN ${actor.platformMembershipId!}::uuid ELSE adjustment_proposed_by END,
      resolved_by = CASE WHEN ${["RESOLVED", "REJECTED", "CLOSED"].includes(status)} THEN ${actor.platformMembershipId!}::uuid ELSE resolved_by END,
      resolved_at = CASE WHEN ${["RESOLVED", "REJECTED", "CLOSED"].includes(status)} THEN CURRENT_TIMESTAMP ELSE resolved_at END,
      updated_at = CURRENT_TIMESTAMP WHERE id = ${id.data}::uuid`;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: `sales.partner_financial_dispute.${input.data.action.toLowerCase()}`, entityType: "PartnerFinancialDispute", entityId: id.data,
      metadata: { ticketReference: dispute.ticket_reference, partnerUserId: dispute.partner_user_id, previousStatus: dispute.status,
        status, resolution: input.data.resolution ?? null, adjustmentAmountMinor: input.data.adjustmentAmountMinor ?? null },
    });
    return { id: id.data, status };
  });
}
