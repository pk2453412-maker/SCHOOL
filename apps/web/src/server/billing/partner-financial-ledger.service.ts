import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@arclivo/database/client";
import { assertMinorUnits } from "@arclivo/billing";

export interface PartnerLedgerEntryInput {
  accountCode: string;
  partnerUserId?: string | null;
  schoolId?: string | null;
  debitMinor?: bigint;
  creditMinor?: bigint;
}

export interface PartnerLedgerTransactionInput {
  idempotencyKey: string;
  transactionType: string;
  partnerUserId?: string | null;
  schoolId?: string | null;
  commissionEventId?: string | null;
  sourceReference?: string | null;
  currency?: string;
  metadata?: Record<string, unknown>;
  createdByMembershipId?: string | null;
  entries: PartnerLedgerEntryInput[];
}

export async function postPartnerFinancialLedgerTransaction(
  tx: Prisma.TransactionClient,
  input: PartnerLedgerTransactionInput,
): Promise<{ id: string; duplicate: boolean }> {
  if (!input.idempotencyKey || input.idempotencyKey.length > 180 || input.entries.length < 2) {
    throw new RangeError("Financial ledger transaction identifiers and entries are invalid");
  }
  let totalDebit = 0n;
  let totalCredit = 0n;
  for (const entry of input.entries) {
    const debit = entry.debitMinor ?? 0n;
    const credit = entry.creditMinor ?? 0n;
    assertMinorUnits(debit);
    assertMinorUnits(credit);
    if ((debit === 0n) === (credit === 0n)) throw new RangeError("Each ledger entry must contain exactly one positive side");
    totalDebit += debit;
    totalCredit += credit;
  }
  if (totalDebit <= 0n || totalDebit !== totalCredit) throw new RangeError("Financial ledger transaction is not balanced");

  const id = randomUUID();
  const reference = `ARC-LED-${id.replaceAll("-", "").toUpperCase()}`;
  const [created] = await tx.$queryRaw<Array<{ id: string }>>`
    INSERT INTO financial_ledger_transactions
      (id, transaction_reference, idempotency_key, transaction_type, partner_user_id, school_id,
       commission_event_id, source_reference, currency, metadata, created_by_membership_id)
    VALUES (${id}::uuid, ${reference}, ${input.idempotencyKey}, ${input.transactionType},
      ${input.partnerUserId ?? null}::uuid, ${input.schoolId ?? null}::uuid,
      ${input.commissionEventId ?? null}::uuid, ${input.sourceReference ?? null}, ${input.currency ?? "INR"},
      ${JSON.stringify(input.metadata ?? {})}::jsonb, ${input.createdByMembershipId ?? null}::uuid)
    ON CONFLICT (idempotency_key) DO NOTHING RETURNING id`;
  if (!created) {
    const [existing] = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM financial_ledger_transactions WHERE idempotency_key = ${input.idempotencyKey}`;
    if (!existing) throw new Error("An idempotent ledger transaction could not be recovered");
    return { id: existing.id, duplicate: true };
  }

  const accountIds = new Map<string, string>();
  for (const code of new Set(input.entries.map((entry) => entry.accountCode))) {
    const [account] = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM financial_ledger_accounts WHERE account_code = ${code}`;
    if (!account) throw new Error(`Ledger account ${code} is not configured`);
    accountIds.set(code, account.id);
  }
  for (const entry of input.entries) {
    await tx.$executeRaw`
      INSERT INTO financial_ledger_entries
        (id, transaction_id, account_id, partner_user_id, school_id, debit_minor, credit_minor)
      VALUES (${randomUUID()}::uuid, ${created.id}::uuid, ${accountIds.get(entry.accountCode)}::uuid,
        ${entry.partnerUserId ?? null}::uuid, ${entry.schoolId ?? null}::uuid,
        ${(entry.debitMinor ?? 0n).toString()}, ${(entry.creditMinor ?? 0n).toString()})`;
  }
  return { id: created.id, duplicate: false };
}

export async function getPartnerLedgerBalances(tx: Prisma.TransactionClient, partnerUserId: string) {
  const rows = await tx.$queryRaw<Array<{ account_code: string; signed_minor: string }>>`
    SELECT a.account_code,
      COALESCE(sum(e.credit_minor::numeric - e.debit_minor::numeric), 0)::text AS signed_minor
    FROM financial_ledger_entries e JOIN financial_ledger_accounts a ON a.id = e.account_id
    WHERE e.partner_user_id = ${partnerUserId}::uuid
    GROUP BY a.account_code`;
  return new Map(rows.map((row) => [row.account_code, BigInt(row.signed_minor)]));
}

export async function getPartnerSchoolLedgerBalances(tx: Prisma.TransactionClient, partnerUserId: string, schoolId: string) {
  const rows = await tx.$queryRaw<Array<{ account_code: string; signed_minor: string }>>`
    SELECT a.account_code,
      COALESCE(sum(e.credit_minor::numeric - e.debit_minor::numeric), 0)::text AS signed_minor
    FROM financial_ledger_entries e JOIN financial_ledger_accounts a ON a.id = e.account_id
    WHERE e.partner_user_id = ${partnerUserId}::uuid AND e.school_id = ${schoolId}::uuid
    GROUP BY a.account_code`;
  return new Map(rows.map((row) => [row.account_code, BigInt(row.signed_minor)]));
}

export async function releaseMaturedPartnerCommissions(tx: Prisma.TransactionClient, partnerUserId: string) {
  const [result] = await tx.$queryRaw<Array<{ released_minor: string }>>`
    SELECT released_minor FROM public.release_matured_sales_partner_commissions(${partnerUserId}::uuid)`;
  return BigInt(result?.released_minor ?? "0");
}
