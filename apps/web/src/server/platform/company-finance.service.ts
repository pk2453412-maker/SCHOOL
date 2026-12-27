import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { getPrismaClient, Prisma } from "@arclivo/database/client";
import type { FinancePeriod, FinanceRegister } from "@/features/platform/finance-period";
import { financeCsv, financeStatement, registerSource, type FinanceRow } from "./company-finance-reports";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction, type VerifiedPlatformActor } from "@arclivo/permissions/server";
import { parseCompanyStatementCsv, StatementCsvInputError } from "./company-reconciliation-parser";
import { z } from "zod";

export class CompanyFinanceError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = "CompanyFinanceError";
  }
}

const minorSchema = z.string().regex(/^[1-9][0-9]{0,18}$/).refine((value) => BigInt(value) <= 9_223_372_036_854_775_807n);
const currencySchema = z.string().regex(/^[A-Z]{3}$/);
const dateSchema = z.iso.date();
const optionalDateSchema = z.union([dateSchema, z.literal("")]).transform((value) => value || undefined).optional();
const optionalUuidSchema = z.union([z.uuid(), z.literal("")]).transform((value) => value || undefined).optional();
const optionalSourceSchema = z.union([z.string().trim().min(3).max(180), z.literal("")]).transform((value) => value || undefined).optional();
const createRecordSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("EXPENSE"), categoryId: z.uuid(), description: z.string().trim().min(3).max(500), expenseDate: dateSchema,
    dueDate: optionalDateSchema, currency: currencySchema, amountMinor: minorSchema, paymentStatus: z.enum(["PAID", "UNPAID"]),
    financialAccountId: optionalUuidSchema, idempotencyKey: z.string().trim().min(12).max(180), sourceReference: optionalSourceSchema }).strict(),
  z.object({ kind: z.literal("INCOME"), description: z.string().trim().min(3).max(500), incomeDate: dateSchema,
    currency: currencySchema, amountMinor: minorSchema, financialAccountId: z.uuid(), incomeKind: z.enum(["OTHER", "INTEREST", "REIMBURSEMENT"]),
    idempotencyKey: z.string().trim().min(12).max(180), sourceReference: optionalSourceSchema }).strict(),
]);
const createAccountSchema = z.object({ accountCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,48}$/),
  name: z.string().trim().min(2).max(160), accountKind: z.enum(["BANK", "CASH"]), currency: currencySchema,
  openingBalanceMinor: z.string().regex(/^(0|[1-9][0-9]{0,18})$/).refine((value) => BigInt(value) <= 9_223_372_036_854_775_807n),
  bankName: z.union([z.string().trim().max(140), z.literal("")]).transform((value) => value || undefined).optional(),
  accountLast4: z.union([z.string().regex(/^\d{4}$/), z.literal("")]).transform((value) => value || undefined).optional(),
  notes: z.union([z.string().trim().max(500), z.literal("")]).transform((value) => value || undefined).optional() }).strict();
const payExpenseSchema = z.object({ financialAccountId: z.uuid(), paidAt: dateSchema,
  idempotencyKey: z.string().trim().min(12).max(180) }).strict();
const accountTransferSchema = z.object({ fromAccountId: z.uuid(), toAccountId: z.uuid(), transferDate: dateSchema,
  amountMinor: minorSchema, reference: z.union([z.string().trim().min(2).max(160), z.literal("")]).transform((value) => value || undefined).optional(),
  idempotencyKey: z.string().trim().min(12).max(140) }).strict().refine((value) => value.fromAccountId !== value.toAccountId);
const createEmployeeSchema = z.object({ employeeCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,48}$/),
  fullName: z.string().trim().min(2).max(180), email: z.union([z.email(), z.literal("")]).transform((value) => value || undefined).optional(),
  department: z.union([z.string().trim().max(120), z.literal("")]).transform((value) => value || undefined).optional(),
  jobTitle: z.union([z.string().trim().max(120), z.literal("")]).transform((value) => value || undefined).optional(),
  joinedOn: dateSchema, currency: currencySchema, baseSalaryMinor: minorSchema }).strict();
const payrollSchema = z.object({ payPeriodStart: dateSchema, payPeriodEnd: dateSchema, currency: currencySchema,
  idempotencyKey: z.string().trim().min(12).max(180) }).strict().refine((value) =>
    value.payPeriodEnd >= value.payPeriodStart && value.payPeriodStart.slice(0, 7) === value.payPeriodEnd.slice(0, 7));
const salaryPaymentSchema = z.object({ financialAccountId: z.uuid(), paidAt: dateSchema,
  paymentReference: z.string().trim().min(3).max(160), idempotencyKey: z.string().trim().min(12).max(180) }).strict();
const vendorSchema = z.object({ vendorCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,48}$/), name: z.string().trim().min(2).max(180),
  email: z.union([z.email(), z.literal("")]).transform((value) => value || undefined).optional(),
  phone: z.union([z.string().trim().max(40), z.literal("")]).transform((value) => value || undefined).optional(),
  taxRegistration: z.union([z.string().trim().max(80), z.literal("")]).transform((value) => value || undefined).optional(),
  paymentTermsDays: z.coerce.number().int().min(0).max(365), notes: z.union([z.string().trim().max(1000), z.literal("")]).transform((value) => value || undefined).optional() }).strict();
const vendorBillSchema = z.object({ vendorId: z.uuid(), categoryId: z.uuid(), vendorInvoiceNumber: z.string().trim().min(1).max(100),
  description: z.string().trim().min(3).max(500), issueDate: dateSchema, dueDate: dateSchema, currency: currencySchema,
  amountMinor: minorSchema }).strict().refine((value) => value.dueDate >= value.issueDate);
const vendorPaymentSchema = z.object({ financialAccountId: z.uuid(), amountMinor: minorSchema, paidAt: dateSchema,
  paymentReference: z.string().trim().min(3).max(160), idempotencyKey: z.string().trim().min(12).max(180) }).strict();
const budgetSchema = z.object({ categoryId: z.uuid(), budgetDate: dateSchema, currency: currencySchema,
  amountMinor: minorSchema, idempotencyKey: z.string().trim().min(12).max(180) }).strict();
const recurringExpenseSchema = z.object({ name: z.string().trim().min(2).max(160), categoryId: z.uuid(),
  vendorId: optionalUuidSchema, amountMinor: minorSchema, currency: currencySchema,
  cadence: z.enum(["WEEKLY", "MONTHLY", "QUARTERLY", "YEARLY"]), nextDueDate: dateSchema,
  description: z.string().trim().min(3).max(500) }).strict();
const periodSchema = z.object({ name: z.string().trim().min(2).max(120), startDate: dateSchema, endDate: dateSchema })
  .strict().refine((value) => value.endDate >= value.startDate);
const periodTransitionSchema = z.object({ status: z.enum(["OPEN", "UNDER_REVIEW", "CLOSED", "REOPENED"]),
  reason: z.string().trim().min(5).max(500) }).strict();
const taxRecordSchema = z.object({
  taxKind: z.string().trim().toUpperCase().regex(/^[A-Z][A-Z0-9_-]{1,39}$/),
  taxPeriod: z.string().trim().min(2).max(32),
  dueDate: optionalDateSchema,
  currency: currencySchema,
  amountMinor: z.union([minorSchema, z.literal("0"), z.literal("")]).transform((value) => value || undefined).optional(),
  externalReference: z.union([z.string().trim().min(2).max(160), z.literal("")]).transform((value) => value || undefined).optional(),
  notes: z.union([z.string().trim().max(1000), z.literal("")]).transform((value) => value || undefined).optional(),
}).strict();
const taxStatusSchema = z.object({
  status: z.enum(["DRAFT", "DUE", "PAID", "FILED"]),
  externalReference: z.union([z.string().trim().min(2).max(160), z.literal("")]).transform((value) => value || undefined).optional(),
  notes: z.union([z.string().trim().max(1000), z.literal("")]).transform((value) => value || undefined).optional(),
}).strict();
const forecastSchema = z.discriminatedUnion("method", [
  z.object({ periodStart: dateSchema, periodEnd: dateSchema, currency: currencySchema, method: z.literal("MANUAL_SCENARIO"),
    revenueMinor: z.string().regex(/^(0|[1-9][0-9]{0,18})$/).refine((value) => BigInt(value) <= 9_223_372_036_854_775_807n),
    expenseMinor: z.string().regex(/^(0|[1-9][0-9]{0,18})$/).refine((value) => BigInt(value) <= 9_223_372_036_854_775_807n),
    assumptions: z.record(z.string().max(80), z.union([z.string().max(500), z.number(), z.boolean(), z.null()])).default({}),
  }).strict().refine((value) => value.periodEnd >= value.periodStart),
  z.object({ periodStart: dateSchema, periodEnd: dateSchema, currency: currencySchema, method: z.literal("RUN_RATE"),
    assumptions: z.record(z.string().max(80), z.union([z.string().max(500), z.number(), z.boolean(), z.null()])).default({}),
  }).strict().refine((value) => value.periodEnd >= value.periodStart),
]);
const bankStatementSchema = z.object({
  financialAccountId: z.uuid(),
  statementReference: z.string().trim().min(2).max(140),
  startDate: dateSchema,
  endDate: dateSchema,
  currency: currencySchema,
  openingBalanceMinor: z.string().regex(/^(0|[1-9][0-9]{0,18})$/).refine((value) => BigInt(value) <= 9_223_372_036_854_775_807n),
  closingBalanceMinor: z.string().regex(/^(0|[1-9][0-9]{0,18})$/).refine((value) => BigInt(value) <= 9_223_372_036_854_775_807n),
  csv: z.string().min(20).max(1_500_000),
}).strict().refine((value) => value.endDate >= value.startDate);
const statementMatchSchema = z.object({ statementEntryId: z.uuid(), journalEntryId: z.uuid() }).strict();

type FinanceRecordInput = z.infer<typeof createRecordSchema>;
type CurrencyTotal = { currency: string; amountMinor: string };

function dateOnly(value: Date) { return value.toISOString().slice(0, 10); }

function companyTransaction<Result>(actor: VerifiedPlatformActor, operation: (tx: Prisma.TransactionClient) => Promise<Result>) {
  if (!actor.platformMembershipId) throw new CompanyFinanceError("An authenticated platform Admin is required.", 403, "FORBIDDEN");
  return withPlatformTransaction(getPrismaClient(), { userId: actor.userId, platformMembershipId: actor.platformMembershipId }, operation,
    { maxWait: 15_000, timeout: 30_000 });
}

async function requireFinancePermission(tx: Prisma.TransactionClient, actor: VerifiedPlatformActor, manage = false) {
  const decision = await authorizePlatformPermissionInTransaction(tx, { actor,
    permission: manage ? "platform.finance.manage" : "platform.billing.invoices.view" });
  if (!decision.allowed || decision.scope !== "PLATFORM") {
    throw new CompanyFinanceError("Company financial data is available to platform Admins only.", 403, "FORBIDDEN");
  }
}

function parseDateRange(from?: string | null, through?: string | null) {
  const today = new Date().toISOString().slice(0, 10);
  const parsedFrom = from || `${today.slice(0, 7)}-01`;
  const parsedThrough = through || today;
  if (!dateSchema.safeParse(parsedFrom).success || !dateSchema.safeParse(parsedThrough).success || parsedFrom > parsedThrough) {
    throw new CompanyFinanceError("Choose a valid date range.", 400, "INVALID_DATE_RANGE");
  }
  return { from: parsedFrom, through: parsedThrough };
}

// PostgreSQL advisory locks return void. Use executeRaw so Prisma never decodes a void column.
async function ensureOpenPeriod(tx: Prisma.TransactionClient, date: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('company-financial-periods-global', 0))`;
  const [existing] = await tx.$queryRaw<Array<{ id: string; status: string }>>`
    SELECT id, status FROM company_financial_periods
    WHERE start_date <= ${date}::date AND end_date >= ${date}::date FOR UPDATE`;
  if (existing) {
    if (!(["OPEN", "REOPENED"] as string[]).includes(existing.status)) {
      throw new CompanyFinanceError("This date falls in a closed financial period.", 409, "PERIOD_CLOSED");
    }
    return existing.id;
  }

  const [overlap] = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM company_financial_periods
    WHERE start_date <= ${date}::date AND end_date >= ${date}::date LIMIT 1`;
  if (overlap) throw new CompanyFinanceError("The financial period could not be opened.", 409, "PERIOD_CONFLICT");
  const year = Number(date.slice(0, 4));
  const start = `${year}-01-01`;
  const end = `${year}-12-31`;
  const [conflict] = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM company_financial_periods WHERE start_date <= ${end}::date AND end_date >= ${start}::date LIMIT 1`;
  if (conflict) throw new CompanyFinanceError("Configure a non-overlapping open financial period for this date.", 409, "PERIOD_REQUIRED");
  const [created] = await tx.$queryRaw<Array<{ id: string }>>`
    INSERT INTO company_financial_periods (name, start_date, end_date, status)
    VALUES (${`Calendar year ${year}`}, ${start}::date, ${end}::date, 'OPEN') RETURNING id`;
  if (!created) throw new CompanyFinanceError("The financial period could not be created.", 503, "PERSISTENCE_UNAVAILABLE");
  return created.id;
}

async function postJournal(tx: Prisma.TransactionClient, input: {
  periodId: string; date: string; currency: string; type: string; description: string; sourceReference?: string;
  idempotencyKey: string; actorMembershipId: string; lines: Array<{ code: string; financialAccountId?: string; debit: string; credit: string; description: string }>;
}) {
  let debitTotal = 0n; let creditTotal = 0n;
  for (const line of input.lines) { debitTotal += BigInt(line.debit); creditTotal += BigInt(line.credit); }
  if (debitTotal <= 0n || debitTotal !== creditTotal) throw new CompanyFinanceError("The journal entries do not balance.", 400, "UNBALANCED_JOURNAL");
  const id = randomUUID();
  const number = `ARC-FJ-${input.date.replaceAll("-", "")}-${id.slice(0, 8).toUpperCase()}`;
  await tx.$executeRaw`INSERT INTO company_financial_journals
    (id, journal_number, idempotency_key, period_id, journal_date, currency, journal_type,
     description, source_reference, status, created_by)
    VALUES (${id}::uuid, ${number}, ${input.idempotencyKey}, ${input.periodId}::uuid,
      ${input.date}::date, ${input.currency}, ${input.type}, ${input.description},
      ${input.sourceReference ?? null}, 'DRAFT', ${input.actorMembershipId}::uuid)`;
  for (const line of input.lines) {
    const [account] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM company_chart_of_accounts WHERE account_code = ${line.code} AND active = true`;
    if (!account) throw new CompanyFinanceError("A required company chart account is unavailable.", 503, "ACCOUNT_UNAVAILABLE");
    await tx.$executeRaw`INSERT INTO company_financial_journal_entries
      (journal_id, account_id, financial_account_id, description, debit_minor, credit_minor)
      VALUES (${id}::uuid, ${account.id}::uuid, ${line.financialAccountId ?? null}::uuid,
        ${line.description}, ${line.debit}, ${line.credit})`;
  }
  await tx.$executeRaw`UPDATE company_financial_journals SET status = 'POSTED' WHERE id = ${id}::uuid`;
  return { id, number };
}

export async function getCompanyFinanceOverview(actor: VerifiedPlatformActor, from?: string | null, through?: string | null, currency = "") {
  const range = parseDateRange(from, through);
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    const [income, expenses, collections, refunds, commissions, receivables, payables, accounts, categories, recent] = await Promise.all([
      tx.$queryRaw<CurrencyTotal[]>(Prisma.sql`SELECT currency, sum(amount::numeric)::text AS "amountMinor"
        FROM (${registerSource("income", { ...range, currency: "" })}) posted GROUP BY currency ORDER BY currency`),
      tx.$queryRaw<CurrencyTotal[]>`SELECT journal.currency, COALESCE(sum(entry.debit_minor::numeric - entry.credit_minor::numeric),0)::text AS "amountMinor"
        FROM company_financial_journal_entries entry JOIN company_chart_of_accounts account ON account.id = entry.account_id
        JOIN company_financial_journals journal ON journal.id = entry.journal_id AND journal.status = 'POSTED'
        WHERE account.account_type = 'EXPENSE' AND journal.journal_date BETWEEN ${range.from}::date AND ${range.through}::date
        GROUP BY journal.currency ORDER BY journal.currency`,
      tx.$queryRaw<CurrencyTotal[]>`SELECT currency, COALESCE(sum(amount_minor::numeric),0)::text AS "amountMinor"
        FROM billing_payments WHERE status IN ('CAPTURED','REFUNDED') AND reversed_at IS NULL AND captured_at >= ${range.from}::date
          AND captured_at < (${range.through}::date + INTERVAL '1 day') GROUP BY currency ORDER BY currency`,
      tx.$queryRaw<CurrencyTotal[]>`SELECT currency, COALESCE(sum(amount_minor::numeric),0)::text AS "amountMinor"
        FROM billing_refunds WHERE status = 'COMPLETED' AND completed_at >= ${range.from}::date
          AND completed_at < (${range.through}::date + INTERVAL '1 day') GROUP BY currency ORDER BY currency`,
      tx.$queryRaw<CurrencyTotal[]>`SELECT t.currency, COALESCE(sum(e.debit_minor::numeric - e.credit_minor::numeric),0)::text AS "amountMinor"
        FROM financial_ledger_entries e JOIN financial_ledger_accounts a ON a.id = e.account_id
        JOIN financial_ledger_transactions t ON t.id = e.transaction_id
        WHERE a.account_code = 'COMMISSION_EXPENSE' AND t.created_at >= ${range.from}::date
          AND t.created_at < (${range.through}::date + INTERVAL '1 day') GROUP BY t.currency ORDER BY t.currency`,
      tx.$queryRaw<CurrencyTotal[]>`SELECT currency, COALESCE(sum(GREATEST(total_minor::numeric - paid_minor::numeric, 0)),0)::text AS "amountMinor"
        FROM billing_invoices WHERE status IN ('ISSUED','PARTIALLY_PAID','OVERDUE') GROUP BY currency ORDER BY currency`,
      tx.$queryRaw<CurrencyTotal[]>`SELECT currency, COALESCE(sum(amount),0)::text AS "amountMinor" FROM (
        SELECT currency, sum(amount_minor::numeric) AS amount FROM company_expenses
          WHERE payment_status = 'UNPAID' AND NOT EXISTS (SELECT 1 FROM company_vendor_bills bill WHERE bill.expense_id = company_expenses.id) GROUP BY currency
        UNION ALL
        SELECT currency, sum(total_minor::numeric - paid_minor::numeric) AS amount FROM company_vendor_bills
          WHERE status IN ('OPEN','PARTIALLY_PAID') GROUP BY currency
        UNION ALL
        SELECT payroll.currency, sum(payment.amount_minor::numeric) AS amount FROM company_salary_payments payment
          JOIN company_payrolls payroll ON payroll.id = payment.payroll_id
          WHERE payroll.status = 'APPROVED' AND payment.payment_status = 'PENDING' GROUP BY payroll.currency
      ) liabilities GROUP BY currency ORDER BY currency`,
      tx.$queryRaw<Array<{ id: string; name: string; accountKind: string; currency: string; openingBalanceMinor: string; accountCode: string; balanceMinor: string }>>`
        SELECT financial.id, financial.name, financial.account_kind AS "accountKind", financial.currency,
          financial.opening_balance_minor AS "openingBalanceMinor", financial.account_code AS "accountCode",
          (financial.opening_balance_minor::numeric + COALESCE(sum(entry.debit_minor::numeric - entry.credit_minor::numeric)
            FILTER (WHERE journal.status = 'POSTED'),0))::text AS "balanceMinor"
        FROM company_financial_accounts financial
        LEFT JOIN company_financial_journal_entries entry ON entry.financial_account_id = financial.id
        LEFT JOIN company_financial_journals journal ON journal.id = entry.journal_id AND journal.status = 'POSTED'
        WHERE financial.active = true GROUP BY financial.id ORDER BY financial.account_kind, financial.name`,
      tx.$queryRaw<Array<{ id: string; code: string; name: string }>>`SELECT id, code, name FROM company_expense_categories WHERE active = true ORDER BY name`,
      tx.$queryRaw<Array<{ id: string; kind: string; description: string; amountMinor: string; currency: string; recordDate: Date }>>`
        SELECT id, kind, description, amount_minor AS "amountMinor", currency, record_date AS "recordDate" FROM (
          SELECT id, 'INCOME'::text AS kind, description, amount_minor, currency, income_date AS record_date FROM company_incomes
          WHERE income_date BETWEEN ${range.from}::date AND ${range.through}::date
          UNION ALL
          SELECT id, 'EXPENSE'::text AS kind, description, amount_minor, currency, expense_date AS record_date FROM company_expenses
          WHERE expense_date BETWEEN ${range.from}::date AND ${range.through}::date
        ) records WHERE (${currency} = '' OR currency = ${currency}) ORDER BY record_date DESC, id DESC LIMIT 8`,
    ]);
    const liabilityRows = await tx.$queryRaw<Array<{ currency: string; amountMinor: string }>>`
      SELECT t.currency, COALESCE(sum(e.credit_minor::numeric - e.debit_minor::numeric),0)::text AS "amountMinor"
      FROM financial_ledger_entries e JOIN financial_ledger_accounts a ON a.id = e.account_id
      JOIN financial_ledger_transactions t ON t.id = e.transaction_id
      WHERE a.account_code IN ('PARTNER_PENDING','PARTNER_AVAILABLE','PARTNER_RESERVED') GROUP BY t.currency ORDER BY t.currency`;
    return {
      range, income, expenses, collections, refunds, commissions, receivables, payables,
      partnerLiability: liabilityRows, accounts, categories,
      recent: recent.map((row) => ({ ...row, recordDate: dateOnly(row.recordDate) })),
      definitions: {
        income: "Posted company income journal entries in the selected date range.",
        expenses: "Posted company expense journals, including approved payroll accruals, in the selected date range.",
        collections: "Captured school subscription payments before refunds and invoice tax adjustments.",
        commissions: "Accrued partner commission expense from the existing partner ledger; no duplicate company posting.",
        profit: "A complete net profit is unavailable until subscription recognition and all company costs are synchronized.",
        cash: "Bank and cash balances are not inferred from payment totals; they require recorded company accounts and journals.",
      },
    };
  });
}

export async function listCompanyFinanceRecords(actor: VerifiedPlatformActor, kind: "EXPENSE" | "INCOME", page = 0, pageSize = 25) {
  const safePage = Math.max(0, Math.min(10_000, Math.trunc(page)));
  const safeSize = Math.max(1, Math.min(100, Math.trunc(pageSize)));
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    const [items, countRows] = kind === "EXPENSE" ? await Promise.all([
      tx.$queryRaw<Array<{ id: string; description: string; amountMinor: string; currency: string; recordDate: Date; category: string | null; paymentStatus: string | null }>>`
        SELECT e.id, e.description, e.amount_minor AS "amountMinor", e.currency, e.expense_date AS "recordDate",
          c.name AS category, e.payment_status AS "paymentStatus" FROM company_expenses e
        JOIN company_expense_categories c ON c.id = e.category_id
        ORDER BY e.expense_date DESC, e.id DESC OFFSET ${safePage * safeSize} LIMIT ${safeSize}`,
      tx.$queryRaw<Array<{ total: bigint }>>`SELECT count(*) AS total FROM company_expenses`,
    ]) : await Promise.all([
      tx.$queryRaw<Array<{ id: string; description: string; amountMinor: string; currency: string; recordDate: Date; category: string | null; paymentStatus: string | null }>>`
        SELECT id, description, amount_minor AS "amountMinor", currency, income_date AS "recordDate",
          income_kind AS category, NULL::text AS "paymentStatus" FROM company_incomes
        ORDER BY income_date DESC, id DESC OFFSET ${safePage * safeSize} LIMIT ${safeSize}`,
      tx.$queryRaw<Array<{ total: bigint }>>`SELECT count(*) AS total FROM company_incomes`,
    ]);
    return { items: items.map((item) => ({ ...item, recordDate: dateOnly(item.recordDate) })), total: Number(countRows[0]?.total ?? 0n), page: safePage, pageSize: safeSize };
  });
}

export async function createCompanyFinanceRecord(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = createRecordSchema.safeParse(input);
  if (!parsed.success) throw new CompanyFinanceError("Enter a valid financial record and amount in minor units.", 400, "INVALID_INPUT");
  const data: FinanceRecordInput = parsed.data;
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor, true);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`${data.kind}:${data.idempotencyKey}`}, 0))`;
    if (data.sourceReference) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`company-finance-source:${data.sourceReference}`}, 0))`;
    const [duplicate] = data.kind === "EXPENSE" ? await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM company_expenses WHERE idempotency_key = ${data.idempotencyKey} OR (${data.sourceReference ?? null}::text IS NOT NULL AND source_reference = ${data.sourceReference ?? null}) LIMIT 1`
      : await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM company_incomes
        WHERE idempotency_key = ${data.idempotencyKey} OR (${data.sourceReference ?? null}::text IS NOT NULL AND source_reference = ${data.sourceReference ?? null}) LIMIT 1`;
    if (duplicate) return { id: duplicate.id, duplicate: true };
    if (data.sourceReference) {
      const [usedByOtherKind] = data.kind === "EXPENSE" ? await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM company_incomes WHERE source_reference = ${data.sourceReference}` : await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM company_expenses WHERE source_reference = ${data.sourceReference}`;
      if (usedByOtherKind) throw new CompanyFinanceError("This source reference is already used by a different financial record.", 409, "SOURCE_REFERENCE_EXISTS");
    }
    const date = data.kind === "EXPENSE" ? data.expenseDate : data.incomeDate;
    const periodId = await ensureOpenPeriod(tx, date);
    const [financialAccount] = await tx.$queryRaw<Array<{ id: string; currency: string; chartAccountId: string; accountKind: string; chartAccountCode: string }>>`
      SELECT financial.id, financial.currency, financial.chart_account_id AS "chartAccountId", financial.account_kind AS "accountKind",
        chart.account_code AS "chartAccountCode"
      FROM company_financial_accounts financial JOIN company_chart_of_accounts chart ON chart.id = financial.chart_account_id
      WHERE financial.id = ${data.financialAccountId ?? "00000000-0000-0000-0000-000000000000"}::uuid AND financial.active = true FOR SHARE OF financial`;
    if (data.kind === "INCOME" || (data.kind === "EXPENSE" && data.paymentStatus === "PAID")) {
      if (!financialAccount) throw new CompanyFinanceError("Select an active company bank or cash account.", 400, "FINANCIAL_ACCOUNT_REQUIRED");
      if (financialAccount.currency !== data.currency) throw new CompanyFinanceError("The account currency must match the record currency.", 400, "CURRENCY_MISMATCH");
    }
    const idempotencyKey = data.idempotencyKey;
    const sourceReference = data.sourceReference;
    let journal: { id: string; number: string };
    if (data.kind === "INCOME") {
      const incomeCode = "COMPANY_OTHER_INCOME";
      journal = await postJournal(tx, { periodId, date, currency: data.currency, type: "MANUAL_INCOME", description: data.description,
        sourceReference, idempotencyKey: `income:${idempotencyKey}`, actorMembershipId: actor.platformMembershipId!,
        lines: [
          { code: financialAccount!.chartAccountCode,
            financialAccountId: financialAccount!.id, debit: data.amountMinor, credit: "0", description: data.description },
          { code: incomeCode, credit: data.amountMinor, debit: "0", description: data.description },
        ] });
      const [created] = await tx.$queryRaw<Array<{ id: string }>>`INSERT INTO company_incomes
        (income_number, idempotency_key, source_reference, period_id, journal_id, income_account_id, financial_account_id,
         description, income_date, currency, amount_minor, income_kind, created_by)
        SELECT ${`ARC-IN-${randomUUID().slice(0, 8).toUpperCase()}`}, ${idempotencyKey}, ${sourceReference ?? null},
          ${periodId}::uuid, ${journal.id}::uuid, account.id, ${financialAccount!.id}::uuid, ${data.description},
          ${data.incomeDate}::date, ${data.currency}, ${data.amountMinor}, ${data.incomeKind}, ${actor.platformMembershipId!}::uuid
        FROM company_chart_of_accounts account WHERE account.account_code = ${incomeCode} RETURNING id`;
      if (!created) throw new CompanyFinanceError("The income entry could not be saved.", 503, "PERSISTENCE_UNAVAILABLE");
      await writeFinanceAudit(tx, actor, "company_income.created", "CompanyIncome", created.id, { amountMinor: data.amountMinor, currency: data.currency });
      return { id: created.id, duplicate: false };
    }

    const [category] = await tx.$queryRaw<Array<{ id: string; accountCode: string }>>`
      SELECT category.id, account.account_code AS "accountCode" FROM company_expense_categories category
      JOIN company_chart_of_accounts account ON account.id = category.expense_account_id
      WHERE category.id = ${data.categoryId}::uuid AND category.active = true`;
    if (!category) throw new CompanyFinanceError("Choose an active company expense category.", 400, "CATEGORY_REQUIRED");
    journal = await postJournal(tx, { periodId, date, currency: data.currency, type: "MANUAL_EXPENSE", description: data.description,
      sourceReference, idempotencyKey: `expense:${idempotencyKey}`, actorMembershipId: actor.platformMembershipId!,
      lines: [
        { code: category.accountCode, debit: data.amountMinor, credit: "0", description: data.description },
        { code: data.paymentStatus === "PAID" ? financialAccount!.chartAccountCode : "COMPANY_PAYABLE",
          ...(data.paymentStatus === "PAID" ? { financialAccountId: financialAccount!.id } : {}), debit: "0", credit: data.amountMinor, description: data.description },
      ] });
    const [created] = await tx.$queryRaw<Array<{ id: string }>>`INSERT INTO company_expenses
      (expense_number, idempotency_key, source_reference, category_id, period_id, journal_id, description, expense_date,
       due_date, currency, amount_minor, payment_status, financial_account_id, created_by)
      VALUES (${`ARC-EX-${randomUUID().slice(0, 8).toUpperCase()}`}, ${idempotencyKey}, ${sourceReference ?? null}, ${category.id}::uuid,
       ${periodId}::uuid, ${journal.id}::uuid, ${data.description}, ${data.expenseDate}::date, ${data.dueDate ?? null}::date,
       ${data.currency}, ${data.amountMinor}, ${data.paymentStatus}, ${data.paymentStatus === "PAID" ? financialAccount!.id : null}::uuid,
       ${actor.platformMembershipId!}::uuid) RETURNING id`;
    if (!created) throw new CompanyFinanceError("The expense entry could not be saved.", 503, "PERSISTENCE_UNAVAILABLE");
    await writeFinanceAudit(tx, actor, "company_expense.created", "CompanyExpense", created.id,
      { amountMinor: data.amountMinor, currency: data.currency, paymentStatus: data.paymentStatus });
    return { id: created.id, duplicate: false };
  });
}

export async function createCompanyFinancialAccount(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = createAccountSchema.safeParse(input);
  if (!parsed.success) throw new CompanyFinanceError("Enter a valid company bank or cash account.", 400, "INVALID_INPUT");
  const data = parsed.data;
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor, true);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`company-account:${data.accountCode}`}, 0))`;
    const [existing] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM company_financial_accounts WHERE account_code = ${data.accountCode}`;
    if (existing) throw new CompanyFinanceError("A company account already uses this code.", 409, "ACCOUNT_EXISTS");
    const chartCode = data.accountKind === "BANK" ? "COMPANY_BANK" : "COMPANY_CASH";
    const [created] = await tx.$queryRaw<Array<{ id: string }>>`
      INSERT INTO company_financial_accounts (account_code, name, account_kind, chart_account_id, currency,
        opening_balance_minor, bank_name, account_last4, notes, created_by)
      SELECT ${data.accountCode}, ${data.name}, ${data.accountKind}, chart.id, ${data.currency},
        '0', ${data.bankName ?? null}, ${data.accountLast4 ?? null}, ${data.notes ?? null}, ${actor.platformMembershipId!}::uuid
      FROM company_chart_of_accounts chart WHERE chart.account_code = ${chartCode} RETURNING id`;
    if (!created) throw new CompanyFinanceError("The company account could not be created.", 503, "PERSISTENCE_UNAVAILABLE");
    if (BigInt(data.openingBalanceMinor) > 0n) {
      const date = new Date().toISOString().slice(0, 10);
      const periodId = await ensureOpenPeriod(tx, date);
      await postJournal(tx, { periodId, date, currency: data.currency, type: "OPENING_BALANCE",
        description: `Opening balance · ${data.name}`, sourceReference: `company-account-opening:${created.id}`,
        idempotencyKey: `company-account-opening:${created.id}`, actorMembershipId: actor.platformMembershipId!, lines: [
          { code: chartCode, financialAccountId: created.id, debit: data.openingBalanceMinor, credit: "0", description: `Opening balance · ${data.name}` },
          { code: "COMPANY_EQUITY", debit: "0", credit: data.openingBalanceMinor, description: `Opening balance · ${data.name}` },
        ] });
    }
    await writeFinanceAudit(tx, actor, "company_financial_account.created", "CompanyFinancialAccount", created.id,
      { accountKind: data.accountKind, currency: data.currency, openingBalanceMinor: data.openingBalanceMinor });
    return { id: created.id };
  });
}

export async function listCompanyAccountTransfers(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    const rows = await tx.$queryRaw<Array<{ id: string; transferDate: Date; fromAccount: string; toAccount: string;
      amountMinor: string; currency: string; reference: string | null }>>`
      SELECT transfer.id, transfer.transfer_date AS "transferDate", source.name AS "fromAccount", destination.name AS "toAccount",
        transfer.amount_minor AS "amountMinor", transfer.currency, transfer.reference
      FROM company_account_transfers transfer
      JOIN company_financial_accounts source ON source.id = transfer.from_account_id
      JOIN company_financial_accounts destination ON destination.id = transfer.to_account_id
      ORDER BY transfer.transfer_date DESC, transfer.id DESC LIMIT 100`;
    return rows.map((row) => ({ ...row, transferDate: dateOnly(row.transferDate) }));
  });
}

async function refreshStatementReconciliation(tx: Prisma.TransactionClient, actor: VerifiedPlatformActor, statementId: string) {
  const [summary] = await tx.$queryRaw<Array<{ accountId: string; endDate: Date; closingBalanceMinor: string; matchedCount: number; totalCount: number; bookClosingMinor: string }>>`
    SELECT statement.financial_account_id AS "accountId", statement.end_date AS "endDate", statement.closing_balance_minor AS "closingBalanceMinor",
      (SELECT count(*)::integer FROM company_bank_statement_entries line WHERE line.statement_id = statement.id
        AND line.matched_journal_entry_id IS NOT NULL) AS "matchedCount",
      (SELECT count(*)::integer FROM company_bank_statement_entries line WHERE line.statement_id = statement.id) AS "totalCount",
      (account.opening_balance_minor::numeric + COALESCE((SELECT sum(journal_line.debit_minor::numeric - journal_line.credit_minor::numeric)
        FROM company_financial_journal_entries journal_line JOIN company_financial_journals journal ON journal.id = journal_line.journal_id
        WHERE journal_line.financial_account_id = account.id AND journal.status = 'POSTED' AND journal.journal_date <= statement.end_date), 0))::text AS "bookClosingMinor"
    FROM company_bank_statements statement
    JOIN company_financial_accounts account ON account.id = statement.financial_account_id
    WHERE statement.id = ${statementId}::uuid
    LIMIT 1`;
  if (!summary) throw new CompanyFinanceError("The bank statement was not found.", 404, "NOT_FOUND");
  const matchedCount = summary.matchedCount;
  const unmatchedCount = summary.totalCount - matchedCount;
  const differenceMinor = (BigInt(summary.closingBalanceMinor) - BigInt(summary.bookClosingMinor)).toString().replace(/^-/, "");
  const completed = unmatchedCount === 0 && differenceMinor === "0";
  await tx.$executeRaw`UPDATE company_financial_reconciliations
    SET matched_count = ${matchedCount}, unmatched_count = ${unmatchedCount}, difference_minor = ${differenceMinor},
      status = ${completed ? "COMPLETED" : "DISCREPANCY"}, completed_by = ${completed ? actor.platformMembershipId : null}::uuid,
      completed_at = ${completed ? new Date() : null}::timestamptz
    WHERE statement_id = ${statementId}::uuid`;
  return { matchedCount, unmatchedCount, differenceMinor, status: completed ? "COMPLETED" : "DISCREPANCY" };
}

export async function listCompanyBankStatements(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    const rows = await tx.$queryRaw<Array<{ id: string; statementReference: string; accountName: string; currency: string;
      startDate: Date; endDate: Date; openingBalanceMinor: string; closingBalanceMinor: string; status: string;
      matchedCount: number; unmatchedCount: number; differenceMinor: string }>>`
      SELECT statement.id, statement.statement_reference AS "statementReference", account.name AS "accountName", statement.currency,
        statement.start_date AS "startDate", statement.end_date AS "endDate", statement.opening_balance_minor AS "openingBalanceMinor",
        statement.closing_balance_minor AS "closingBalanceMinor", reconciliation.status, reconciliation.matched_count AS "matchedCount",
        reconciliation.unmatched_count AS "unmatchedCount", reconciliation.difference_minor AS "differenceMinor"
      FROM company_bank_statements statement JOIN company_financial_accounts account ON account.id = statement.financial_account_id
      JOIN company_financial_reconciliations reconciliation ON reconciliation.statement_id = statement.id
      ORDER BY statement.imported_at DESC LIMIT 100`;
    return rows.map((row) => ({ ...row, startDate: dateOnly(row.startDate), endDate: dateOnly(row.endDate) }));
  });
}

export async function importCompanyBankStatement(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = bankStatementSchema.safeParse(input);
  if (!parsed.success) throw new CompanyFinanceError("Enter a valid bank statement and CSV file.", 400, "INVALID_INPUT");
  const data = parsed.data;
  let lines: ReturnType<typeof parseCompanyStatementCsv>;
  try { lines = parseCompanyStatementCsv(data.csv, data.startDate, data.endDate); }
  catch (error) {
    if (error instanceof StatementCsvInputError) throw new CompanyFinanceError(error.message, error.code === "STATEMENT_TOO_LARGE" ? 413 : 400, error.code);
    throw error;
  }
  const opening = BigInt(data.openingBalanceMinor);
  const computedClosing = lines.reduce((balance, line) => balance + BigInt(line.creditMinor) - BigInt(line.debitMinor), opening);
  if (computedClosing < 0n || computedClosing > 9_223_372_036_854_775_807n || computedClosing !== BigInt(data.closingBalanceMinor)) {
    throw new CompanyFinanceError("Opening balance plus statement credits minus debits must equal the entered closing balance.", 400, "STATEMENT_BALANCE_MISMATCH");
  }
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor, true);
    const [account] = await tx.$queryRaw<Array<{ id: string; currency: string; name: string }>>`
      SELECT id, currency, name FROM company_financial_accounts WHERE id = ${data.financialAccountId}::uuid AND active = true FOR UPDATE`;
    if (!account) throw new CompanyFinanceError("Choose an active company bank or cash account.", 404, "ACCOUNT_NOT_FOUND");
    if (account.currency !== data.currency) throw new CompanyFinanceError("The statement currency must match the company account.", 400, "CURRENCY_MISMATCH");
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`company-statement:${data.financialAccountId}:${data.statementReference}`}, 0))`;
    const canonical = JSON.stringify({ accountId: data.financialAccountId, statementReference: data.statementReference,
      startDate: data.startDate, endDate: data.endDate, currency: data.currency,
      openingBalanceMinor: data.openingBalanceMinor, closingBalanceMinor: data.closingBalanceMinor, lines });
    const importHash = createHash("sha256").update(canonical).digest("hex");
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`company-statement-hash:${importHash}`}, 0))`;
    const [existing] = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM company_bank_statements WHERE financial_account_id = ${data.financialAccountId}::uuid
        AND (statement_reference = ${data.statementReference} OR import_hash = ${importHash})`;
    if (existing) throw new CompanyFinanceError("This statement or an identical statement file was already imported.", 409, "DUPLICATE_STATEMENT");
    const [statement] = await tx.$queryRaw<Array<{ id: string }>>`
      INSERT INTO company_bank_statements (financial_account_id, statement_reference, start_date, end_date, currency,
        opening_balance_minor, closing_balance_minor, import_hash, imported_by)
      VALUES (${account.id}::uuid, ${data.statementReference}, ${data.startDate}::date, ${data.endDate}::date, ${data.currency},
        ${data.openingBalanceMinor}, ${data.closingBalanceMinor}, ${importHash}, ${actor.platformMembershipId!}::uuid) RETURNING id`;
    if (!statement) throw new CompanyFinanceError("The bank statement could not be saved.", 503, "PERSISTENCE_UNAVAILABLE");
    const lineRows = lines.map((line, index) => ({
      lineHash: createHash("sha256").update(`${index}\0${line.transactionDate}\0${line.description}\0${line.externalReference ?? ""}\0${line.debitMinor}\0${line.creditMinor}`).digest("hex"),
      ...line, currency: data.currency,
    }));
    await tx.$executeRaw`INSERT INTO company_bank_statement_entries
      (statement_id, external_reference, line_hash, transaction_date, description, currency, debit_minor, credit_minor)
      SELECT ${statement.id}::uuid, imported."externalReference", imported."lineHash", imported."transactionDate"::date,
        imported.description, imported.currency, imported."debitMinor", imported."creditMinor"
      FROM jsonb_to_recordset(${JSON.stringify(lineRows)}::jsonb) AS imported(
        "lineHash" text, "transactionDate" text, description text, "externalReference" text, "debitMinor" text, "creditMinor" text, currency text)`;
    await tx.$executeRaw`INSERT INTO company_financial_reconciliations (statement_id, created_by) VALUES
      (${statement.id}::uuid, ${actor.platformMembershipId!}::uuid)`;
    await tx.$executeRaw`WITH statement_rows AS (
      SELECT id, transaction_date, currency, CASE WHEN credit_minor <> '0' THEN credit_minor ELSE debit_minor END AS amount_minor,
        CASE WHEN credit_minor <> '0' THEN 'IN' ELSE 'OUT' END AS movement
      FROM company_bank_statement_entries WHERE statement_id = ${statement.id}::uuid
    ), statement_counts AS (
      SELECT transaction_date, currency, amount_minor, movement, count(*) AS occurrences FROM statement_rows
      GROUP BY transaction_date, currency, amount_minor, movement
    ), journal_rows AS (
      SELECT line.id, journal.journal_date AS transaction_date, journal.currency,
        CASE WHEN line.debit_minor <> '0' THEN line.debit_minor ELSE line.credit_minor END AS amount_minor,
        CASE WHEN line.debit_minor <> '0' THEN 'IN' ELSE 'OUT' END AS movement
      FROM company_financial_journal_entries line JOIN company_financial_journals journal ON journal.id = line.journal_id
      WHERE line.financial_account_id = ${data.financialAccountId}::uuid AND journal.status = 'POSTED'
        AND journal.journal_date BETWEEN ${data.startDate}::date AND ${data.endDate}::date
        AND NOT EXISTS (SELECT 1 FROM company_bank_statement_entries used WHERE used.matched_journal_entry_id = line.id)
    ), journal_counts AS (
      SELECT transaction_date, currency, amount_minor, movement, count(*) AS occurrences FROM journal_rows
      GROUP BY transaction_date, currency, amount_minor, movement
    ), unique_matches AS (
      SELECT statement_rows.id AS statement_entry_id, journal_rows.id AS journal_entry_id
      FROM statement_rows JOIN statement_counts USING (transaction_date, currency, amount_minor, movement)
      JOIN journal_rows USING (transaction_date, currency, amount_minor, movement)
      JOIN journal_counts USING (transaction_date, currency, amount_minor, movement)
      WHERE statement_counts.occurrences = 1 AND journal_counts.occurrences = 1
    )
    UPDATE company_bank_statement_entries statement_line SET matched_journal_entry_id = unique_matches.journal_entry_id, matched_at = CURRENT_TIMESTAMP
    FROM unique_matches WHERE statement_line.id = unique_matches.statement_entry_id`;
    const reconciliation = await refreshStatementReconciliation(tx, actor, statement.id);
    await writeFinanceAudit(tx, actor, "company_bank_statement.imported", "CompanyBankStatement", statement.id,
      { statementReference: data.statementReference, rowCount: String(lines.length), status: reconciliation.status });
    return { id: statement.id, rowCount: lines.length, ...reconciliation };
  });
}

export async function getCompanyBankStatementDetail(actor: VerifiedPlatformActor, statementId: string, requestedPage = 0) {
  if (!z.uuid().safeParse(statementId).success) throw new CompanyFinanceError("The statement identifier is invalid.", 400, "INVALID_INPUT");
  const page = Number.isSafeInteger(requestedPage) && requestedPage >= 0 ? Math.min(100_000, requestedPage) : 0;
  const pageSize = 100;
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    const [statement] = await tx.$queryRaw<Array<{ id: string; statementReference: string; accountName: string; financialAccountId: string;
      currency: string; startDate: Date; endDate: Date; status: string; matchedCount: number; unmatchedCount: number; differenceMinor: string }>>`
      SELECT statement.id, statement.statement_reference AS "statementReference", account.name AS "accountName",
        statement.financial_account_id AS "financialAccountId", statement.currency, statement.start_date AS "startDate",
        statement.end_date AS "endDate", reconciliation.status, reconciliation.matched_count AS "matchedCount",
        reconciliation.unmatched_count AS "unmatchedCount", reconciliation.difference_minor AS "differenceMinor"
      FROM company_bank_statements statement JOIN company_financial_accounts account ON account.id = statement.financial_account_id
      JOIN company_financial_reconciliations reconciliation ON reconciliation.statement_id = statement.id
      WHERE statement.id = ${statementId}::uuid`;
    if (!statement) throw new CompanyFinanceError("The bank statement was not found.", 404, "NOT_FOUND");
    const [entryCount] = await tx.$queryRaw<Array<{ total: number }>>`
      SELECT count(*)::integer AS total FROM company_bank_statement_entries WHERE statement_id = ${statementId}::uuid`;
    const entries = await tx.$queryRaw<Array<{ id: string; transactionDate: Date; description: string; externalReference: string | null;
      debitMinor: string; creditMinor: string; matchedJournalEntryId: string | null }>>`
      SELECT id, transaction_date AS "transactionDate", description, external_reference AS "externalReference",
        debit_minor AS "debitMinor", credit_minor AS "creditMinor", matched_journal_entry_id AS "matchedJournalEntryId"
      FROM company_bank_statement_entries WHERE statement_id = ${statementId}::uuid ORDER BY transaction_date, id LIMIT ${pageSize} OFFSET ${page * pageSize}`;
    const candidateRows = entries.length ? await tx.$queryRaw<Array<{ statementEntryId: string; journalEntryId: string; journalNumber: string;
      journalDate: Date; description: string | null; amountMinor: string; movement: string }>>`
      SELECT statement_line.id AS "statementEntryId", journal_line.id AS "journalEntryId", journal.journal_number AS "journalNumber",
        journal.journal_date AS "journalDate", journal_line.description, statement_line.credit_minor AS "amountMinor", 'IN' AS movement
      FROM company_bank_statement_entries statement_line
      JOIN company_bank_statements statement ON statement.id = statement_line.statement_id
      JOIN company_financial_journal_entries journal_line ON journal_line.financial_account_id = statement.financial_account_id
      JOIN company_financial_journals journal ON journal.id = journal_line.journal_id AND journal.status = 'POSTED'
      WHERE statement_line.statement_id = ${statementId}::uuid AND statement_line.matched_journal_entry_id IS NULL
        AND statement_line.id IN (SELECT value::uuid FROM jsonb_array_elements_text(${JSON.stringify(entries.map((entry) => entry.id))}::jsonb) AS page_ids(value))
        AND statement_line.credit_minor <> '0' AND journal_line.debit_minor = statement_line.credit_minor
        AND journal_line.credit_minor = '0' AND journal.currency = statement_line.currency AND journal.journal_date = statement_line.transaction_date
        AND NOT EXISTS (SELECT 1 FROM company_bank_statement_entries used WHERE used.matched_journal_entry_id = journal_line.id)
      UNION ALL
      SELECT statement_line.id, journal_line.id, journal.journal_number, journal.journal_date, journal_line.description,
        statement_line.debit_minor, 'OUT'
      FROM company_bank_statement_entries statement_line
      JOIN company_bank_statements statement ON statement.id = statement_line.statement_id
      JOIN company_financial_journal_entries journal_line ON journal_line.financial_account_id = statement.financial_account_id
      JOIN company_financial_journals journal ON journal.id = journal_line.journal_id AND journal.status = 'POSTED'
      WHERE statement_line.statement_id = ${statementId}::uuid AND statement_line.matched_journal_entry_id IS NULL
        AND statement_line.id IN (SELECT value::uuid FROM jsonb_array_elements_text(${JSON.stringify(entries.map((entry) => entry.id))}::jsonb) AS page_ids(value))
        AND statement_line.debit_minor <> '0' AND journal_line.credit_minor = statement_line.debit_minor
        AND journal_line.debit_minor = '0' AND journal.currency = statement_line.currency AND journal.journal_date = statement_line.transaction_date
        AND NOT EXISTS (SELECT 1 FROM company_bank_statement_entries used WHERE used.matched_journal_entry_id = journal_line.id)
      ORDER BY "journalDate" DESC, "journalNumber" LIMIT 5_000` : [];
    const candidates = new Map<string, typeof candidateRows>();
    for (const candidate of candidateRows) candidates.set(candidate.statementEntryId, [...(candidates.get(candidate.statementEntryId) ?? []), candidate]);
    return {
      ...statement, startDate: dateOnly(statement.startDate), endDate: dateOnly(statement.endDate), page, pageSize, totalEntryCount: entryCount?.total ?? 0,
      entries: entries.map((entry) => ({ ...entry, transactionDate: dateOnly(entry.transactionDate), candidates: candidates.get(entry.id) ?? [] })),
    };
  });
}

export async function matchCompanyBankStatementEntry(actor: VerifiedPlatformActor, statementId: string, input: unknown) {
  if (!z.uuid().safeParse(statementId).success) throw new CompanyFinanceError("The statement identifier is invalid.", 400, "INVALID_INPUT");
  const parsed = statementMatchSchema.safeParse(input);
  if (!parsed.success) throw new CompanyFinanceError("Choose a statement row and a matching posted journal entry.", 400, "INVALID_INPUT");
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor, true);
    const [statementAccount] = await tx.$queryRaw<Array<{ financialAccountId: string }>>`
      SELECT financial_account_id AS "financialAccountId" FROM company_bank_statements WHERE id = ${statementId}::uuid`;
    if (!statementAccount) throw new CompanyFinanceError("The bank statement was not found.", 404, "NOT_FOUND");
    await tx.$queryRaw`SELECT id FROM company_financial_accounts WHERE id = ${statementAccount.financialAccountId}::uuid FOR UPDATE`;
    const [statementLine] = await tx.$queryRaw<Array<{ id: string; financialAccountId: string; currency: string; transactionDate: Date; debitMinor: string; creditMinor: string; matchedJournalEntryId: string | null }>>`
      SELECT line.id, statement.financial_account_id AS "financialAccountId", line.currency, line.transaction_date AS "transactionDate",
        line.debit_minor AS "debitMinor", line.credit_minor AS "creditMinor", line.matched_journal_entry_id AS "matchedJournalEntryId"
      FROM company_bank_statement_entries line JOIN company_bank_statements statement ON statement.id = line.statement_id
      WHERE statement.id = ${statementId}::uuid AND line.id = ${parsed.data.statementEntryId}::uuid FOR UPDATE OF line`;
    if (!statementLine) throw new CompanyFinanceError("The statement row was not found.", 404, "NOT_FOUND");
    if (statementLine.matchedJournalEntryId) throw new CompanyFinanceError("This statement row already has a journal match.", 409, "ALREADY_MATCHED");
    const [journalLine] = await tx.$queryRaw<Array<{ id: string; matched: boolean }>>`
      SELECT line.id, EXISTS (SELECT 1 FROM company_bank_statement_entries used WHERE used.matched_journal_entry_id = line.id) AS matched
      FROM company_financial_journal_entries line JOIN company_financial_journals journal ON journal.id = line.journal_id
      WHERE line.id = ${parsed.data.journalEntryId}::uuid AND line.financial_account_id = ${statementLine.financialAccountId}::uuid
        AND journal.status = 'POSTED' AND journal.currency = ${statementLine.currency} AND journal.journal_date = ${statementLine.transactionDate}::date
        AND ((${statementLine.creditMinor} <> '0' AND line.debit_minor = ${statementLine.creditMinor} AND line.credit_minor = '0')
          OR (${statementLine.debitMinor} <> '0' AND line.credit_minor = ${statementLine.debitMinor} AND line.debit_minor = '0')) FOR UPDATE OF line`;
    if (!journalLine) throw new CompanyFinanceError("The selected journal does not match this statement row's account, date, currency and amount.", 409, "MATCH_MISMATCH");
    if (journalLine.matched) throw new CompanyFinanceError("This journal entry is already matched to another statement row.", 409, "ALREADY_MATCHED");
    await tx.$executeRaw`UPDATE company_bank_statement_entries SET matched_journal_entry_id = ${journalLine.id}::uuid, matched_at = CURRENT_TIMESTAMP
      WHERE id = ${statementLine.id}::uuid AND matched_journal_entry_id IS NULL`;
    const reconciliation = await refreshStatementReconciliation(tx, actor, statementId);
    await writeFinanceAudit(tx, actor, "company_bank_statement.entry_matched", "CompanyBankStatement", statementId,
      { statementEntryId: statementLine.id, journalEntryId: journalLine.id });
    return reconciliation;
  });
}

export async function createCompanyAccountTransfer(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = accountTransferSchema.safeParse(input);
  if (!parsed.success) throw new CompanyFinanceError("Enter a valid transfer between company accounts.", 400, "INVALID_INPUT");
  const data = parsed.data;
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor, true);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`company-transfer:${data.idempotencyKey}`}, 0))`;
    const [existing] = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM company_account_transfers WHERE idempotency_key = ${data.idempotencyKey}`;
    if (existing) return { id: existing.id, duplicate: true };
    const accounts = await tx.$queryRaw<Array<{ id: string; name: string; currency: string; chartAccountCode: string }>>`
      SELECT financial.id, financial.name, financial.currency, chart.account_code AS "chartAccountCode"
      FROM company_financial_accounts financial JOIN company_chart_of_accounts chart ON chart.id = financial.chart_account_id
      WHERE financial.id IN (${data.fromAccountId}::uuid, ${data.toAccountId}::uuid) AND financial.active = true FOR UPDATE OF financial`;
    const source = accounts.find((item) => item.id === data.fromAccountId);
    const destination = accounts.find((item) => item.id === data.toAccountId);
    if (!source || !destination) throw new CompanyFinanceError("Choose two active company accounts.", 404, "ACCOUNT_NOT_FOUND");
    if (source.currency !== destination.currency) throw new CompanyFinanceError("Internal transfers must use accounts in the same currency.", 400, "CURRENCY_MISMATCH");
    const periodId = await ensureOpenPeriod(tx, data.transferDate);
    const sourceReference = `company-transfer:${data.idempotencyKey}`;
    const journal = await postJournal(tx, { periodId, date: data.transferDate, currency: source.currency, type: "ACCOUNT_TRANSFER",
      description: data.reference ? `Internal account transfer · ${data.reference}` : `Internal account transfer · ${source.name} to ${destination.name}`,
      sourceReference, idempotencyKey: sourceReference, actorMembershipId: actor.platformMembershipId!, lines: [
        { code: destination.chartAccountCode, financialAccountId: destination.id, debit: data.amountMinor, credit: "0", description: "Transfer received" },
        { code: source.chartAccountCode, financialAccountId: source.id, debit: "0", credit: data.amountMinor, description: "Transfer sent" },
      ] });
    const [created] = await tx.$queryRaw<Array<{ id: string }>>`
      INSERT INTO company_account_transfers (from_account_id, to_account_id, journal_id, idempotency_key,
        amount_minor, currency, transfer_date, reference, created_by)
      VALUES (${source.id}::uuid, ${destination.id}::uuid, ${journal.id}::uuid, ${data.idempotencyKey},
        ${data.amountMinor}, ${source.currency}, ${data.transferDate}::date, ${data.reference ?? null},
        ${actor.platformMembershipId!}::uuid) RETURNING id`;
    if (!created) throw new CompanyFinanceError("The company transfer could not be saved.", 503, "PERSISTENCE_UNAVAILABLE");
    await writeFinanceAudit(tx, actor, "company_account_transfer.posted", "CompanyAccountTransfer", created.id,
      { amountMinor: data.amountMinor, currency: source.currency });
    return { id: created.id, journalNumber: journal.number, duplicate: false };
  });
}

export async function getCompanySaasRevenueAnalytics(actor: VerifiedPlatformActor, from?: string | null, through?: string | null) {
  const range = parseDateRange(from, through);
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    const [subscriptionRows, collectionRows, refundRows, commissionRows] = await Promise.all([
      tx.$queryRaw<Array<{ schoolId: string; schoolName: string; currency: string; activeSubscriptions: number; mrrMinor: string }>>`
        SELECT school.id AS "schoolId", school.name AS "schoolName", subscription.currency,
          count(*)::integer AS "activeSubscriptions",
          sum(round((subscription.agreed_price_minor::numeric + COALESCE((
            SELECT sum(addon.unit_minor::numeric * addon.quantity) FROM billing_subscription_add_ons addon
            WHERE addon.subscription_id = subscription.id AND addon.school_id = subscription.school_id AND addon.quantity > 0
          ),0)) / CASE subscription.billing_cycle
            WHEN 'MONTHLY' THEN 1 WHEN 'QUARTERLY' THEN 3 WHEN 'HALF_YEARLY' THEN 6 WHEN 'YEARLY' THEN 12 ELSE 0 END))::text AS "mrrMinor"
        FROM school_subscriptions subscription JOIN schools school ON school.id = subscription.school_id
        WHERE subscription.status = 'ACTIVE' AND subscription.current_period_end > CURRENT_TIMESTAMP
          AND subscription.billing_cycle IN ('MONTHLY','QUARTERLY','HALF_YEARLY','YEARLY')
          AND (subscription.trial_ends_at IS NULL OR subscription.trial_ends_at <= CURRENT_TIMESTAMP)
        GROUP BY school.id, school.name, subscription.currency ORDER BY school.name, subscription.currency`,
      tx.$queryRaw<Array<{ schoolId: string; schoolName: string; currency: string; amountMinor: string }>>`
        SELECT school.id AS "schoolId", school.name AS "schoolName", payment.currency,
          sum(payment.amount_minor::numeric)::text AS "amountMinor"
        FROM billing_payments payment JOIN schools school ON school.id = payment.school_id
        WHERE payment.status IN ('CAPTURED','REFUNDED') AND payment.reversed_at IS NULL AND payment.captured_at >= ${range.from}::date
          AND payment.captured_at < (${range.through}::date + INTERVAL '1 day')
        GROUP BY school.id, school.name, payment.currency`,
      tx.$queryRaw<Array<{ schoolId: string; schoolName: string; currency: string; amountMinor: string }>>`
        SELECT school.id AS "schoolId", school.name AS "schoolName", refund.currency,
          sum(refund.amount_minor::numeric)::text AS "amountMinor"
        FROM billing_refunds refund JOIN schools school ON school.id = refund.school_id
        WHERE refund.status = 'COMPLETED' AND refund.completed_at >= ${range.from}::date
          AND refund.completed_at < (${range.through}::date + INTERVAL '1 day')
        GROUP BY school.id, school.name, refund.currency`,
      tx.$queryRaw<Array<{ schoolId: string; schoolName: string; currency: string; amountMinor: string }>>`
        SELECT school.id AS "schoolId", school.name AS "schoolName", transaction.currency,
          sum(entry.debit_minor::numeric - entry.credit_minor::numeric)::text AS "amountMinor"
        FROM financial_ledger_transactions transaction
        JOIN financial_ledger_entries entry ON entry.transaction_id = transaction.id
        JOIN financial_ledger_accounts account ON account.id = entry.account_id
        JOIN schools school ON school.id = transaction.school_id
        WHERE account.account_code = 'COMMISSION_EXPENSE' AND transaction.created_at >= ${range.from}::date
          AND transaction.created_at < (${range.through}::date + INTERVAL '1 day')
        GROUP BY school.id, school.name, transaction.currency`,
    ]);
    type SchoolRollup = { schoolId: string; schoolName: string; currency: string; activeSubscriptions: number;
      mrrMinor: bigint; collectionsMinor: bigint; refundsMinor: bigint; commissionMinor: bigint };
    const schools = new Map<string, SchoolRollup>();
    const ensure = (row: { schoolId: string; schoolName: string; currency: string }) => {
      const key = `${row.schoolId}:${row.currency}`;
      let rollup = schools.get(key);
      if (!rollup) {
        rollup = { ...row, activeSubscriptions: 0, mrrMinor: 0n, collectionsMinor: 0n, refundsMinor: 0n, commissionMinor: 0n };
        schools.set(key, rollup);
      }
      return rollup;
    };
    for (const row of subscriptionRows) { const value = ensure(row); value.activeSubscriptions += row.activeSubscriptions; value.mrrMinor += BigInt(row.mrrMinor); }
    for (const row of collectionRows) ensure(row).collectionsMinor += BigInt(row.amountMinor);
    for (const row of refundRows) ensure(row).refundsMinor += BigInt(row.amountMinor);
    for (const row of commissionRows) ensure(row).commissionMinor += BigInt(row.amountMinor);
    const bySchool = [...schools.values()].map((row) => ({ ...row, mrrMinor: row.mrrMinor.toString(),
      arrMinor: (row.mrrMinor * 12n).toString(), collectionsMinor: row.collectionsMinor.toString(),
      refundsMinor: row.refundsMinor.toString(), commissionMinor: row.commissionMinor.toString(),
      collectedContributionMinor: (row.collectionsMinor - row.refundsMinor - row.commissionMinor).toString() }))
      .sort((left, right) => left.schoolName.localeCompare(right.schoolName) || left.currency.localeCompare(right.currency));
    const currencies = new Map<string, { currency: string; activeSubscriptions: number; mrrMinor: bigint; collectionsMinor: bigint; refundsMinor: bigint; commissionMinor: bigint }>();
    for (const row of schools.values()) {
      const total = currencies.get(row.currency) ?? { currency: row.currency, activeSubscriptions: 0, mrrMinor: 0n, collectionsMinor: 0n, refundsMinor: 0n, commissionMinor: 0n };
      total.activeSubscriptions += row.activeSubscriptions; total.mrrMinor += row.mrrMinor; total.collectionsMinor += row.collectionsMinor;
      total.refundsMinor += row.refundsMinor; total.commissionMinor += row.commissionMinor; currencies.set(row.currency, total);
    }
    return {
      range,
      totals: [...currencies.values()].map((row) => ({ currency: row.currency, activeSubscriptions: row.activeSubscriptions,
        mrrMinor: row.mrrMinor.toString(), arrMinor: (row.mrrMinor * 12n).toString(), collectionsMinor: row.collectionsMinor.toString(),
        refundsMinor: row.refundsMinor.toString(), commissionMinor: row.commissionMinor.toString(),
        collectedContributionMinor: (row.collectionsMinor - row.refundsMinor - row.commissionMinor).toString() })),
      schools: bySchool,
      definitions: {
        recurringRevenue: "Active subscription charges and recurring add-ons normalized to a monthly rate.",
        collectedContribution: "Captured subscription payments minus completed refunds and posted partner commission expense for the selected period.",
        profitability: "Contribution excludes shared hosting, communication, support and payroll costs.",
      },
    };
  });
}

export async function listCompanyEmployees(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    return tx.$queryRaw<Array<{ id: string; employeeCode: string; fullName: string; email: string | null; department: string | null;
      jobTitle: string | null; employmentStatus: string; joinedOn: Date; currency: string | null; baseSalaryMinor: string | null }>>`
      SELECT employee.id, employee.employee_code AS "employeeCode", employee.full_name AS "fullName", employee.email,
        employee.department, employee.job_title AS "jobTitle", employee.employment_status AS "employmentStatus",
        employee.joined_on AS "joinedOn", compensation.currency, compensation.base_salary_minor AS "baseSalaryMinor"
      FROM company_employees employee LEFT JOIN LATERAL (
        SELECT currency, base_salary_minor FROM company_employee_compensation
        WHERE employee_id = employee.id AND effective_from <= CURRENT_DATE AND (effective_to IS NULL OR effective_to >= CURRENT_DATE)
        ORDER BY effective_from DESC LIMIT 1
      ) compensation ON true ORDER BY employee.employment_status, employee.full_name`;
  });
}

export async function createCompanyEmployee(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = createEmployeeSchema.safeParse(input);
  if (!parsed.success) throw new CompanyFinanceError("Enter valid company employee and compensation details.", 400, "INVALID_INPUT");
  const data = parsed.data;
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor, true);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`company-employee:${data.employeeCode}`}, 0))`;
    const [duplicate] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM company_employees WHERE employee_code = ${data.employeeCode}`;
    if (duplicate) throw new CompanyFinanceError("A company employee already uses this code.", 409, "EMPLOYEE_EXISTS");
    const [employee] = await tx.$queryRaw<Array<{ id: string }>>`INSERT INTO company_employees
      (employee_code, full_name, email, department, job_title, joined_on, created_by)
      VALUES (${data.employeeCode}, ${data.fullName}, ${data.email ?? null}, ${data.department ?? null}, ${data.jobTitle ?? null},
        ${data.joinedOn}::date, ${actor.platformMembershipId!}::uuid) RETURNING id`;
    if (!employee) throw new CompanyFinanceError("The employee could not be saved.", 503, "PERSISTENCE_UNAVAILABLE");
    await tx.$executeRaw`INSERT INTO company_employee_compensation (employee_id, currency, base_salary_minor, effective_from, created_by)
      VALUES (${employee.id}::uuid, ${data.currency}, ${data.baseSalaryMinor}, ${data.joinedOn}::date, ${actor.platformMembershipId!}::uuid)`;
    await writeFinanceAudit(tx, actor, "company_employee.created", "CompanyEmployee", employee.id,
      { currency: data.currency, baseSalaryMinor: data.baseSalaryMinor });
    return { id: employee.id };
  });
}

export async function listCompanyVendors(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    return tx.$queryRaw<Array<{ id: string; vendorCode: string; name: string; email: string | null; phone: string | null;
      taxRegistration: string | null; paymentTermsDays: number; status: string }>>`
      SELECT id, vendor_code AS "vendorCode", name, email, phone, tax_registration AS "taxRegistration",
        payment_terms_days AS "paymentTermsDays", status FROM company_vendors ORDER BY status, name`;
  });
}

export async function createCompanyVendor(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = vendorSchema.safeParse(input);
  if (!parsed.success) throw new CompanyFinanceError("Enter valid company vendor details.", 400, "INVALID_INPUT");
  const data = parsed.data;
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor, true);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`company-vendor:${data.vendorCode}`}, 0))`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`company-vendor-name:${data.name.toLocaleLowerCase("en-US")}`}, 0))`;
    const [existing] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM company_vendors WHERE vendor_code = ${data.vendorCode}`;
    if (existing) throw new CompanyFinanceError("A company vendor already uses this code.", 409, "VENDOR_EXISTS");
    const [sameName] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM company_vendors WHERE lower(name) = lower(${data.name})`;
    if (sameName) throw new CompanyFinanceError("A company vendor already uses this name.", 409, "VENDOR_EXISTS");
    const [vendor] = await tx.$queryRaw<Array<{ id: string }>>`INSERT INTO company_vendors
      (vendor_code, name, email, phone, tax_registration, payment_terms_days, notes, created_by)
      VALUES (${data.vendorCode}, ${data.name}, ${data.email ?? null}, ${data.phone ?? null}, ${data.taxRegistration ?? null},
        ${data.paymentTermsDays}, ${data.notes ?? null}, ${actor.platformMembershipId!}::uuid) RETURNING id`;
    if (!vendor) throw new CompanyFinanceError("The company vendor could not be saved.", 503, "PERSISTENCE_UNAVAILABLE");
    await writeFinanceAudit(tx, actor, "company_vendor.created", "CompanyVendor", vendor.id, { vendorCode: data.vendorCode });
    return { id: vendor.id };
  });
}

export async function listCompanyVendorBills(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    return tx.$queryRaw<Array<{ id: string; vendorName: string; vendorInvoiceNumber: string; issueDate: Date; dueDate: Date;
      currency: string; totalMinor: string; paidMinor: string; status: string }>>`
      SELECT bill.id, vendor.name AS "vendorName", bill.vendor_invoice_number AS "vendorInvoiceNumber",
        bill.issue_date AS "issueDate", bill.due_date AS "dueDate", bill.currency, bill.total_minor AS "totalMinor",
        bill.paid_minor AS "paidMinor", bill.status FROM company_vendor_bills bill
      JOIN company_vendors vendor ON vendor.id = bill.vendor_id ORDER BY bill.due_date, bill.id`;
  });
}

export async function createCompanyVendorBill(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = vendorBillSchema.safeParse(input);
  if (!parsed.success) throw new CompanyFinanceError("Enter valid vendor bill details.", 400, "INVALID_INPUT");
  const data = parsed.data;
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor, true);
    const invoiceNumber = data.vendorInvoiceNumber.trim().toUpperCase();
    const sourceReference = `vendor-bill:${data.vendorId}:${invoiceNumber}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${sourceReference}, 0))`;
    const [duplicate] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM company_vendor_bills
      WHERE vendor_id = ${data.vendorId}::uuid AND upper(vendor_invoice_number) = ${invoiceNumber}`;
    if (duplicate) return { id: duplicate.id, duplicate: true };
    const [vendor] = await tx.$queryRaw<Array<{ id: string; status: string }>>`SELECT id, status FROM company_vendors WHERE id = ${data.vendorId}::uuid`;
    if (!vendor || vendor.status !== "ACTIVE") throw new CompanyFinanceError("Select an active company vendor.", 400, "VENDOR_REQUIRED");
    const [category] = await tx.$queryRaw<Array<{ id: string; accountCode: string }>>`SELECT category.id, account.account_code AS "accountCode"
      FROM company_expense_categories category JOIN company_chart_of_accounts account ON account.id = category.expense_account_id
      WHERE category.id = ${data.categoryId}::uuid AND category.active = true`;
    if (!category) throw new CompanyFinanceError("Choose an active expense category.", 400, "CATEGORY_REQUIRED");
    const periodId = await ensureOpenPeriod(tx, data.issueDate);
    const key = `vendor-bill:${randomUUID()}`;
    const journal = await postJournal(tx, { periodId, date: data.issueDate, currency: data.currency, type: "VENDOR_BILL",
      description: data.description, sourceReference, idempotencyKey: key, actorMembershipId: actor.platformMembershipId!, lines: [
        { code: category.accountCode, debit: data.amountMinor, credit: "0", description: data.description },
        { code: "COMPANY_PAYABLE", debit: "0", credit: data.amountMinor, description: data.description },
      ] });
    const [expense] = await tx.$queryRaw<Array<{ id: string }>>`INSERT INTO company_expenses
      (expense_number, idempotency_key, source_reference, category_id, vendor_id, period_id, journal_id, description,
       expense_date, due_date, currency, amount_minor, payment_status, created_by)
      VALUES (${`ARC-EX-${randomUUID().slice(0, 8).toUpperCase()}`}, ${`${key}:expense`}, ${sourceReference}, ${category.id}::uuid,
        ${vendor.id}::uuid, ${periodId}::uuid, ${journal.id}::uuid, ${data.description}, ${data.issueDate}::date,
        ${data.dueDate}::date, ${data.currency}, ${data.amountMinor}, 'UNPAID', ${actor.platformMembershipId!}::uuid) RETURNING id`;
    const [bill] = await tx.$queryRaw<Array<{ id: string }>>`INSERT INTO company_vendor_bills
      (vendor_id, expense_id, vendor_invoice_number, issue_date, due_date, currency, total_minor, created_by)
      VALUES (${vendor.id}::uuid, ${expense.id}::uuid, ${invoiceNumber}, ${data.issueDate}::date,
        ${data.dueDate}::date, ${data.currency}, ${data.amountMinor}, ${actor.platformMembershipId!}::uuid) RETURNING id`;
    if (!bill) throw new CompanyFinanceError("The vendor bill could not be saved.", 503, "PERSISTENCE_UNAVAILABLE");
    await writeFinanceAudit(tx, actor, "company_vendor_bill.created", "CompanyVendorBill", bill.id,
      { amountMinor: data.amountMinor, currency: data.currency, vendorInvoiceNumber: invoiceNumber });
    return { id: bill.id, duplicate: false };
  });
}

export async function recordCompanyVendorPayment(actor: VerifiedPlatformActor, vendorBillId: string, input: unknown) {
  const id = z.uuid().safeParse(vendorBillId);
  const parsed = vendorPaymentSchema.safeParse(input);
  if (!id.success || !parsed.success) throw new CompanyFinanceError("Enter valid vendor payment details.", 400, "INVALID_INPUT");
  const data = parsed.data;
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor, true);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`vendor-payment:${data.idempotencyKey}`}, 0))`;
    const [duplicate] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM company_vendor_payments WHERE idempotency_key = ${data.idempotencyKey}`;
    if (duplicate) return { id: duplicate.id, duplicate: true };
    const [referenceUsed] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM company_vendor_payments WHERE payment_reference = ${data.paymentReference}`;
    if (referenceUsed) throw new CompanyFinanceError("This bank or transfer reference has already been recorded.", 409, "PAYMENT_REFERENCE_EXISTS");
    const [bill] = await tx.$queryRaw<Array<{ id: string; expenseId: string | null; currency: string; totalMinor: string; paidMinor: string; status: string }>>`
      SELECT id, expense_id AS "expenseId", currency, total_minor AS "totalMinor", paid_minor AS "paidMinor", status
      FROM company_vendor_bills WHERE id = ${id.data}::uuid FOR UPDATE`;
    if (!bill) throw new CompanyFinanceError("The vendor bill was not found.", 404, "NOT_FOUND");
    if (bill.status === "VOID" || bill.status === "PAID") throw new CompanyFinanceError("This vendor bill cannot accept another payment.", 409, "INVALID_STATUS");
    if (BigInt(data.amountMinor) > BigInt(bill.totalMinor) - BigInt(bill.paidMinor)) throw new CompanyFinanceError("The payment is greater than the bill balance.", 400, "AMOUNT_TOO_LARGE");
    const [account] = await tx.$queryRaw<Array<{ id: string; currency: string; chartAccountCode: string }>>`
      SELECT financial.id, financial.currency, chart.account_code AS "chartAccountCode" FROM company_financial_accounts financial
      JOIN company_chart_of_accounts chart ON chart.id = financial.chart_account_id
      WHERE financial.id = ${data.financialAccountId}::uuid AND financial.active = true FOR SHARE OF financial`;
    if (!account || account.currency !== bill.currency) throw new CompanyFinanceError("Select an active company account in the bill currency.", 400, "CURRENCY_MISMATCH");
    const periodId = await ensureOpenPeriod(tx, data.paidAt);
    const journal = await postJournal(tx, { periodId, date: data.paidAt, currency: bill.currency, type: "VENDOR_PAYMENT",
      description: `Vendor bill payment · ${data.paymentReference}`, sourceReference: `vendor-payment:${data.idempotencyKey}`,
      idempotencyKey: `vendor-payment:${data.idempotencyKey}`, actorMembershipId: actor.platformMembershipId!, lines: [
        { code: "COMPANY_PAYABLE", debit: data.amountMinor, credit: "0", description: "Vendor bill payable" },
        { code: account.chartAccountCode, financialAccountId: account.id, debit: "0", credit: data.amountMinor, description: "Vendor payment" },
      ] });
    const [payment] = await tx.$queryRaw<Array<{ id: string }>>`INSERT INTO company_vendor_payments
      (vendor_bill_id, financial_account_id, journal_id, idempotency_key, payment_reference, amount_minor, paid_at, created_by)
      VALUES (${bill.id}::uuid, ${account.id}::uuid, ${journal.id}::uuid, ${data.idempotencyKey}, ${data.paymentReference},
        ${data.amountMinor}, ${data.paidAt}::date, ${actor.platformMembershipId!}::uuid) RETURNING id`;
    const newPaid = BigInt(bill.paidMinor) + BigInt(data.amountMinor);
    const isPaid = newPaid === BigInt(bill.totalMinor);
    await tx.$executeRaw`UPDATE company_vendor_bills SET paid_minor = ${newPaid.toString()},
      status = ${isPaid ? "PAID" : "PARTIALLY_PAID"} WHERE id = ${bill.id}::uuid`;
    if (isPaid && bill.expenseId) await tx.$executeRaw`UPDATE company_expenses SET payment_status = 'PAID',
      financial_account_id = ${account.id}::uuid WHERE id = ${bill.expenseId}::uuid`;
    await writeFinanceAudit(tx, actor, "company_vendor_payment.recorded", "CompanyVendorBill", bill.id,
      { amountMinor: data.amountMinor, currency: bill.currency, paymentReference: data.paymentReference });
    return { id: payment.id, duplicate: false };
  });
}

export async function listCompanyBudgets(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    const [categories, budgets] = await Promise.all([
      tx.$queryRaw<Array<{ id: string; code: string; name: string }>>`SELECT id, code, name FROM company_budget_categories WHERE active = true ORDER BY name`,
      tx.$queryRaw<Array<{ id: string; budgetReference: string; category: string; periodName: string; periodStart: Date; periodEnd: Date;
        currency: string; amountMinor: string; spentMinor: string; status: string }>>`
        SELECT budget.id, budget.budget_reference AS "budgetReference", category.name AS category,
          period.name AS "periodName", period.start_date AS "periodStart", period.end_date AS "periodEnd",
          budget.currency, budget.amount_minor AS "amountMinor", budget.status,
          COALESCE(sum(entry.debit_minor::numeric - entry.credit_minor::numeric)
            FILTER (WHERE journal.status = 'POSTED' AND account.account_type = 'EXPENSE'),0)::text AS "spentMinor"
        FROM company_budgets budget JOIN company_budget_categories category ON category.id = budget.category_id
        JOIN company_financial_periods period ON period.id = budget.period_id
        LEFT JOIN company_financial_journal_entries entry ON entry.account_id = category.account_id
        LEFT JOIN company_financial_journals journal ON journal.id = entry.journal_id AND journal.period_id = budget.period_id
        LEFT JOIN company_chart_of_accounts account ON account.id = entry.account_id
        GROUP BY budget.id, category.name, period.name, period.start_date, period.end_date
        ORDER BY period.start_date DESC, category.name`,
    ]);
    return { categories, budgets };
  });
}

export async function getCompanyBalanceSheet(actor: VerifiedPlatformActor, through?: string | null) {
  const asOf = through || new Date().toISOString().slice(0, 10);
  if (!dateSchema.safeParse(asOf).success) throw new CompanyFinanceError("Choose a valid balance sheet date.", 400, "INVALID_DATE_RANGE");
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    const lines = await tx.$queryRaw<Array<{ currency: string; accountCode: string; name: string; accountType: string; amountMinor: string }>>`
      SELECT journal.currency, account.account_code AS "accountCode", account.name, account.account_type AS "accountType",
        COALESCE(sum(CASE WHEN account.normal_side = 'DEBIT' THEN entry.debit_minor::numeric - entry.credit_minor::numeric
          ELSE entry.credit_minor::numeric - entry.debit_minor::numeric END),0)::text AS "amountMinor"
      FROM company_chart_of_accounts account JOIN company_financial_journal_entries entry ON entry.account_id = account.id
      JOIN company_financial_journals journal ON journal.id = entry.journal_id
      WHERE journal.status = 'POSTED' AND journal.journal_date <= ${asOf}::date AND account.account_type IN ('ASSET','LIABILITY','EQUITY')
      GROUP BY journal.currency, account.account_code, account.name, account.account_type
      HAVING COALESCE(sum(entry.debit_minor::numeric + entry.credit_minor::numeric),0) > 0
      ORDER BY journal.currency, account.account_type, account.account_code`;
    const earnings = await tx.$queryRaw<Array<{ currency: string; amountMinor: string }>>`
      SELECT journal.currency,
        COALESCE(sum(CASE WHEN account.account_type = 'INCOME' THEN entry.credit_minor::numeric - entry.debit_minor::numeric
          WHEN account.account_type = 'EXPENSE' THEN entry.credit_minor::numeric - entry.debit_minor::numeric ELSE 0 END),0)::text AS "amountMinor"
      FROM company_financial_journal_entries entry JOIN company_chart_of_accounts account ON account.id = entry.account_id
      JOIN company_financial_journals journal ON journal.id = entry.journal_id
      WHERE journal.status = 'POSTED' AND journal.journal_date <= ${asOf}::date AND account.account_type IN ('INCOME','EXPENSE')
      GROUP BY journal.currency ORDER BY journal.currency`;
    return { asOf, lines, currentEarnings: earnings,
      definition: "Balances use posted company journals through the selected date. Subscription invoices and collections are included only after their company accounting synchronization exists." };
  });
}

export async function listCompanyCashMovements(actor: VerifiedPlatformActor, page = 0, pageSize = 50) {
  const safePage = Math.max(0, Math.min(10_000, Math.trunc(page)));
  const safeSize = Math.max(1, Math.min(100, Math.trunc(pageSize)));
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    const [items, countRows] = await Promise.all([
      tx.$queryRaw<Array<{ id: string; journalNumber: string; journalDate: Date; accountName: string; description: string;
        currency: string; debitMinor: string; creditMinor: string }>>`
        SELECT entry.id, journal.journal_number AS "journalNumber", journal.journal_date AS "journalDate",
          financial.name AS "accountName", COALESCE(entry.description, journal.description) AS description,
          journal.currency, entry.debit_minor AS "debitMinor", entry.credit_minor AS "creditMinor"
        FROM company_financial_journal_entries entry JOIN company_financial_journals journal ON journal.id = entry.journal_id
        JOIN company_financial_accounts financial ON financial.id = entry.financial_account_id
        WHERE journal.status = 'POSTED' ORDER BY journal.journal_date DESC, entry.id DESC
        OFFSET ${safePage * safeSize} LIMIT ${safeSize}`,
      tx.$queryRaw<Array<{ total: bigint }>>`SELECT count(*) AS total FROM company_financial_journal_entries entry
        JOIN company_financial_journals journal ON journal.id = entry.journal_id
        WHERE journal.status = 'POSTED' AND entry.financial_account_id IS NOT NULL`,
    ]);
    return { items: items.map((item) => ({ ...item, journalDate: dateOnly(item.journalDate) })),
      total: Number(countRows[0]?.total ?? 0n), page: safePage, pageSize: safeSize };
  });
}

export async function getCompanyFinanceStatement(actor: VerifiedPlatformActor, period: FinancePeriod) {
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    return financeStatement(tx, period);
  });
}

export async function getFinanceRegister(actor: VerifiedPlatformActor, report: FinanceRegister, period: FinancePeriod, page: number, pageSize = 25) {
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    const source = registerSource(report, period);
    const [items, totals] = await Promise.all([
      tx.$queryRaw<FinanceRow[]>(Prisma.sql`SELECT * FROM (${source}) r
        ORDER BY date DESC, id DESC OFFSET ${page * pageSize} LIMIT ${pageSize}`),
      tx.$queryRaw<Array<{ currency: string; count: number; amount: string; debit: string; credit: string }>>(
        Prisma.sql`SELECT currency, count(*)::int AS count, sum(amount::numeric)::text AS amount,
          sum(debit::numeric)::text AS debit, sum(credit::numeric)::text AS credit
          FROM (${source}) r GROUP BY currency ORDER BY currency`),
    ]);
    return { items, totals, total: totals.reduce((sum, row) => sum + row.count, 0), page, pageSize };
  });
}

export async function createCompanyBudget(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = budgetSchema.safeParse(input);
  if (!parsed.success) throw new CompanyFinanceError("Enter a valid company budget.", 400, "INVALID_INPUT");
  const data = parsed.data;
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor, true);
    const [existing] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM company_budgets
      WHERE idempotency_key = ${data.idempotencyKey} LIMIT 1`;
    if (existing) return { id: existing.id, duplicate: true };
    const periodId = await ensureOpenPeriod(tx, data.budgetDate);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`company-budget:${periodId}:${data.categoryId}:${data.currency}`}, 0))`;
    const [category] = await tx.$queryRaw<Array<{ id: string; accountId: string | null; name: string }>>`
      SELECT id, account_id AS "accountId", name FROM company_budget_categories WHERE id = ${data.categoryId}::uuid AND active = true`;
    if (!category) throw new CompanyFinanceError("Choose an active budget category.", 400, "CATEGORY_REQUIRED");
    const [existingBudget] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM company_budgets
      WHERE period_id = ${periodId}::uuid AND category_id = ${category.id}::uuid AND currency = ${data.currency}`;
    if (existingBudget) throw new CompanyFinanceError("A budget already exists for this category, period and currency.", 409, "BUDGET_EXISTS");
    const [budget] = await tx.$queryRaw<Array<{ id: string }>>`INSERT INTO company_budgets
      (budget_reference, period_id, category_id, currency, amount_minor, idempotency_key, created_by)
      VALUES (${`ARC-BG-${randomUUID().slice(0, 8).toUpperCase()}`}, ${periodId}::uuid, ${category.id}::uuid,
        ${data.currency}, ${data.amountMinor}, ${data.idempotencyKey}, ${actor.platformMembershipId!}::uuid) RETURNING id`;
    if (!budget) throw new CompanyFinanceError("The company budget could not be saved.", 503, "PERSISTENCE_UNAVAILABLE");
    await writeFinanceAudit(tx, actor, "company_budget.created", "CompanyBudget", budget.id,
      { category: category.name, currency: data.currency, amountMinor: data.amountMinor });
    return { id: budget.id, duplicate: false };
  });
}

export async function listCompanyRecurringExpenses(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    return tx.$queryRaw<Array<{ id: string; name: string; category: string; vendor: string | null; amountMinor: string;
      currency: string; cadence: string; nextDueDate: Date; active: boolean; description: string }>>`
      SELECT recurring.id, recurring.name, category.name AS category, vendor.name AS vendor, recurring.amount_minor AS "amountMinor",
        recurring.currency, recurring.cadence, recurring.next_due_date AS "nextDueDate", recurring.active, recurring.description
      FROM company_recurring_expenses recurring JOIN company_expense_categories category ON category.id = recurring.category_id
      LEFT JOIN company_vendors vendor ON vendor.id = recurring.vendor_id ORDER BY recurring.active DESC, recurring.next_due_date`;
  });
}

export async function createCompanyRecurringExpense(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = recurringExpenseSchema.safeParse(input);
  if (!parsed.success) throw new CompanyFinanceError("Enter valid recurring company expense details.", 400, "INVALID_INPUT");
  const data = parsed.data;
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor, true);
    const [category] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM company_expense_categories WHERE id = ${data.categoryId}::uuid AND active`;
    if (!category) throw new CompanyFinanceError("Choose an active company expense category.", 400, "CATEGORY_REQUIRED");
    if (data.vendorId) {
      const [vendor] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM company_vendors WHERE id = ${data.vendorId}::uuid AND status = 'ACTIVE'`;
      if (!vendor) throw new CompanyFinanceError("Choose an active company vendor.", 400, "VENDOR_REQUIRED");
    }
    const [schedule] = await tx.$queryRaw<Array<{ id: string }>>`INSERT INTO company_recurring_expenses
      (name, category_id, vendor_id, amount_minor, currency, cadence, next_due_date, description, created_by)
      VALUES (${data.name}, ${data.categoryId}::uuid, ${data.vendorId ?? null}::uuid, ${data.amountMinor}, ${data.currency},
        ${data.cadence}, ${data.nextDueDate}::date, ${data.description}, ${actor.platformMembershipId!}::uuid) RETURNING id`;
    if (!schedule) throw new CompanyFinanceError("The recurring expense could not be saved.", 503, "PERSISTENCE_UNAVAILABLE");
    await writeFinanceAudit(tx, actor, "company_recurring_expense.created", "CompanyRecurringExpense", schedule.id,
      { amountMinor: data.amountMinor, currency: data.currency, cadence: data.cadence });
    return { id: schedule.id };
  });
}

export async function listCompanyFinancialPeriods(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    return tx.$queryRaw<Array<{ id: string; name: string; startDate: Date; endDate: Date; status: string; closedAt: Date | null }>>`
      SELECT id, name, start_date AS "startDate", end_date AS "endDate", status, closed_at AS "closedAt"
      FROM company_financial_periods ORDER BY start_date DESC`;
  });
}

export async function createCompanyFinancialPeriod(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = periodSchema.safeParse(input);
  if (!parsed.success) throw new CompanyFinanceError("Enter a valid company financial period.", 400, "INVALID_INPUT");
  const data = parsed.data;
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor, true);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('company-financial-periods-global', 0))`;
    const [overlap] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM company_financial_periods
      WHERE start_date <= ${data.endDate}::date AND end_date >= ${data.startDate}::date LIMIT 1`;
    if (overlap) throw new CompanyFinanceError("Company financial periods cannot overlap.", 409, "PERIOD_OVERLAP");
    const [period] = await tx.$queryRaw<Array<{ id: string }>>`INSERT INTO company_financial_periods(name, start_date, end_date, status)
      VALUES (${data.name}, ${data.startDate}::date, ${data.endDate}::date, 'OPEN') RETURNING id`;
    if (!period) throw new CompanyFinanceError("The company financial period could not be saved.", 503, "PERSISTENCE_UNAVAILABLE");
    await writeFinanceAudit(tx, actor, "company_financial_period.created", "CompanyFinancialPeriod", period.id, { reason: data.name });
    return { id: period.id };
  });
}

export async function transitionCompanyFinancialPeriod(actor: VerifiedPlatformActor, periodId: string, input: unknown) {
  const id = z.uuid().safeParse(periodId);
  const parsed = periodTransitionSchema.safeParse(input);
  if (!id.success || !parsed.success) throw new CompanyFinanceError("Enter a valid financial period decision and reason.", 400, "INVALID_INPUT");
  const data = parsed.data;
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor, true);
    const [period] = await tx.$queryRaw<Array<{ status: string }>>`SELECT status FROM company_financial_periods WHERE id = ${id.data}::uuid FOR UPDATE`;
    if (!period) throw new CompanyFinanceError("The financial period was not found.", 404, "NOT_FOUND");
    const allowed = (period.status === "OPEN" && ["UNDER_REVIEW", "CLOSED"].includes(data.status)) ||
      (period.status === "UNDER_REVIEW" && ["OPEN", "CLOSED"].includes(data.status)) ||
      (period.status === "CLOSED" && data.status === "REOPENED") ||
      (period.status === "REOPENED" && data.status === "CLOSED");
    if (!allowed) throw new CompanyFinanceError("This financial period status transition is not allowed.", 409, "INVALID_STATUS");
    if (data.status === "CLOSED") {
      const [draft] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM company_financial_journals
        WHERE period_id = ${id.data}::uuid AND status = 'DRAFT' LIMIT 1`;
      if (draft) throw new CompanyFinanceError("Post or cancel draft journals before closing this period.", 409, "DRAFT_JOURNALS_REMAIN");
    }
    await tx.$executeRaw`UPDATE company_financial_periods SET status = ${data.status},
      closed_at = ${data.status === "CLOSED" ? new Date() : null}, closed_by = ${data.status === "CLOSED" ? actor.platformMembershipId! : null}::uuid
      WHERE id = ${id.data}::uuid`;
    await writeFinanceAudit(tx, actor, "company_financial_period.status_changed", "CompanyFinancialPeriod", id.data,
      { from: period.status, to: data.status, reason: data.reason });
    return { id: id.data, status: data.status };
  });
}

export async function listCompanyTaxRecords(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    const rows = await tx.$queryRaw<Array<{ id: string; taxKind: string; taxPeriod: string; dueDate: Date | null;
      currency: string; amountMinor: string | null; status: string; externalReference: string | null; notes: string | null;
      createdAt: Date }>>`
      SELECT id, tax_kind AS "taxKind", tax_period AS "taxPeriod", due_date AS "dueDate", currency,
        amount_minor AS "amountMinor", status, external_reference AS "externalReference", notes, created_at AS "createdAt"
      FROM company_tax_records ORDER BY due_date NULLS LAST, tax_period DESC, tax_kind`;
    return rows.map((row) => ({ ...row, dueDate: row.dueDate ? dateOnly(row.dueDate) : null }));
  });
}

export async function createCompanyTaxRecord(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = taxRecordSchema.safeParse(input);
  if (!parsed.success) throw new CompanyFinanceError("Enter a valid tax record.", 400, "INVALID_INPUT");
  const data = parsed.data;
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor, true);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`company-tax:${data.taxKind}:${data.taxPeriod}`}, 0))`;
    const [existing] = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM company_tax_records WHERE tax_kind = ${data.taxKind} AND tax_period = ${data.taxPeriod}`;
    if (existing) throw new CompanyFinanceError("A tax record already exists for this type and period.", 409, "TAX_RECORD_EXISTS");
    const [created] = await tx.$queryRaw<Array<{ id: string }>>`
      INSERT INTO company_tax_records (tax_kind, tax_period, due_date, currency, amount_minor, status,
        external_reference, notes, created_by)
      VALUES (${data.taxKind}, ${data.taxPeriod}, ${data.dueDate ?? null}::date, ${data.currency},
        ${data.amountMinor ?? null}, 'DRAFT', ${data.externalReference ?? null}, ${data.notes ?? null},
        ${actor.platformMembershipId!}::uuid) RETURNING id`;
    if (!created) throw new CompanyFinanceError("The tax record could not be saved.", 503, "PERSISTENCE_UNAVAILABLE");
    await writeFinanceAudit(tx, actor, "company_tax_record.created", "CompanyTaxRecord", created.id,
      { taxKind: data.taxKind, taxPeriod: data.taxPeriod, currency: data.currency });
    return { id: created.id };
  });
}

export async function updateCompanyTaxRecord(actor: VerifiedPlatformActor, recordId: string, input: unknown) {
  if (!z.uuid().safeParse(recordId).success) throw new CompanyFinanceError("The tax record identifier is invalid.", 400, "INVALID_INPUT");
  const parsed = taxStatusSchema.safeParse(input);
  if (!parsed.success) throw new CompanyFinanceError("Enter a valid tax record update.", 400, "INVALID_INPUT");
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor, true);
    const [record] = await tx.$queryRaw<Array<{ id: string; status: string; externalReference: string | null }>>`
      SELECT id, status, external_reference AS "externalReference" FROM company_tax_records WHERE id = ${recordId}::uuid FOR UPDATE`;
    if (!record) throw new CompanyFinanceError("The tax record was not found.", 404, "NOT_FOUND");
    const allowed: Record<string, readonly string[]> = {
      DRAFT: ["DUE", "PAID"], DUE: ["PAID"], PAID: ["FILED"], FILED: [],
    };
    if (record.status !== parsed.data.status && !allowed[record.status]?.includes(parsed.data.status)) {
      throw new CompanyFinanceError("That tax status transition is not allowed.", 409, "INVALID_STATUS_TRANSITION");
    }
    if (["PAID", "FILED"].includes(parsed.data.status) && !(parsed.data.externalReference || record.externalReference)) {
      throw new CompanyFinanceError("Record the payment or filing reference before marking this tax item paid or filed.", 400, "REFERENCE_REQUIRED");
    }
    await tx.$executeRaw`UPDATE company_tax_records SET status = ${parsed.data.status},
      external_reference = COALESCE(${parsed.data.externalReference ?? null}, external_reference),
      notes = COALESCE(${parsed.data.notes ?? null}, notes) WHERE id = ${recordId}::uuid`;
    await writeFinanceAudit(tx, actor, "company_tax_record.status_changed", "CompanyTaxRecord", recordId,
      { from: record.status, to: parsed.data.status });
    return { id: recordId, status: parsed.data.status };
  });
}

export async function listCompanyRevenueForecasts(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    const rows = await tx.$queryRaw<Array<{ id: string; forecastReference: string; periodStart: Date; periodEnd: Date;
      currency: string; revenueMinor: string; expenseMinor: string; method: string; assumptions: Prisma.JsonValue; createdAt: Date }>>`
      SELECT id, forecast_reference AS "forecastReference", period_start AS "periodStart", period_end AS "periodEnd",
        currency, revenue_minor AS "revenueMinor", expense_minor AS "expenseMinor", method, assumptions, created_at AS "createdAt"
      FROM company_revenue_forecasts ORDER BY created_at DESC LIMIT 100`;
    return rows.map((row) => ({ ...row, periodStart: dateOnly(row.periodStart), periodEnd: dateOnly(row.periodEnd) }));
  });
}

export async function createCompanyRevenueForecast(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = forecastSchema.safeParse(input);
  if (!parsed.success) throw new CompanyFinanceError("Enter a valid forecast scenario.", 400, "INVALID_INPUT");
  const data = parsed.data;
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor, true);
    let revenueMinor = data.method === "MANUAL_SCENARIO" ? data.revenueMinor : "0";
    let expenseMinor = data.method === "MANUAL_SCENARIO" ? data.expenseMinor : "0";
    let assumptions = data.assumptions;
    if (data.method === "RUN_RATE") {
      const [runRate] = await tx.$queryRaw<Array<{ incomeMinor: string; expenseMinor: string }>>`
        SELECT
          COALESCE(sum(CASE WHEN account.account_type = 'INCOME' THEN entry.credit_minor::numeric - entry.debit_minor::numeric ELSE 0 END),0)::text AS "incomeMinor",
          COALESCE(sum(CASE WHEN account.account_type = 'EXPENSE' THEN entry.debit_minor::numeric - entry.credit_minor::numeric ELSE 0 END),0)::text AS "expenseMinor"
        FROM company_financial_journal_entries entry
        JOIN company_chart_of_accounts account ON account.id = entry.account_id
        JOIN company_financial_journals journal ON journal.id = entry.journal_id AND journal.status = 'POSTED'
        WHERE journal.currency = ${data.currency} AND journal.journal_date >= CURRENT_DATE - INTERVAL '90 days'
          AND journal.journal_date < CURRENT_DATE`;
      if (BigInt(runRate?.incomeMinor ?? "0") < 0n || BigInt(runRate?.expenseMinor ?? "0") < 0n) {
        throw new CompanyFinanceError("The trailing ledger has net reversal balances. Review posted corrections or enter a manual scenario.", 409, "NEGATIVE_RUN_RATE");
      }
      const periodDays = Math.max(1, Math.floor((Date.parse(`${data.periodEnd}T00:00:00Z`) - Date.parse(`${data.periodStart}T00:00:00Z`)) / 86_400_000) + 1);
      revenueMinor = ((BigInt(runRate?.incomeMinor ?? "0") * BigInt(periodDays) + 45n) / 90n).toString();
      expenseMinor = ((BigInt(runRate?.expenseMinor ?? "0") * BigInt(periodDays) + 45n) / 90n).toString();
      if (BigInt(revenueMinor) > 9_223_372_036_854_775_807n || BigInt(expenseMinor) > 9_223_372_036_854_775_807n) {
        throw new CompanyFinanceError("This projection exceeds the supported ledger amount range.", 400, "FORECAST_AMOUNT_TOO_LARGE");
      }
      assumptions = { ...assumptions, trailingDays: 90, source: "POSTED_COMPANY_JOURNALS", projectedDays: periodDays };
    }
    const id = randomUUID();
    const reference = `ARC-FC-${id.slice(0, 10).toUpperCase()}`;
    await tx.$executeRaw`INSERT INTO company_revenue_forecasts
      (id, forecast_reference, period_start, period_end, currency, revenue_minor, expense_minor, method, assumptions, created_by)
      VALUES (${id}::uuid, ${reference}, ${data.periodStart}::date, ${data.periodEnd}::date, ${data.currency},
        ${revenueMinor}, ${expenseMinor}, ${data.method}, ${JSON.stringify(assumptions)}::jsonb,
        ${actor.platformMembershipId!}::uuid)`;
    await writeFinanceAudit(tx, actor, "company_revenue_forecast.created", "CompanyRevenueForecast", id,
      { currency: data.currency, method: data.method, revenueMinor, expenseMinor });
    return { id, forecastReference: reference, revenueMinor, expenseMinor,
      projectedResultMinor: (BigInt(revenueMinor) - BigInt(expenseMinor)).toString() };
  });
}

export async function getCompanyBreakEvenInputs(actor: VerifiedPlatformActor, currency: string) {
  if (!currencySchema.safeParse(currency).success) throw new CompanyFinanceError("Choose a valid currency.", 400, "INVALID_INPUT");
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    const [row] = await tx.$queryRaw<Array<{ expenseMinor: string; activeDays: number }>>`
      SELECT COALESCE(sum(entry.debit_minor::numeric - entry.credit_minor::numeric),0)::text AS "expenseMinor",
        greatest(1, least(90, CURRENT_DATE - min(journal.journal_date) + 1))::int AS "activeDays"
      FROM company_financial_journal_entries entry
      JOIN company_chart_of_accounts account ON account.id = entry.account_id AND account.account_type = 'EXPENSE'
      JOIN company_financial_journals journal ON journal.id = entry.journal_id AND journal.status = 'POSTED'
      WHERE journal.currency = ${currency} AND journal.journal_date >= CURRENT_DATE - INTERVAL '90 days'
        AND journal.journal_date < CURRENT_DATE`;
    const averageMonthlyFixedCostsMinor = ((BigInt(row?.expenseMinor ?? "0") * 30n) / BigInt(Math.max(1, row?.activeDays ?? 30))).toString();
    return { currency, averageMonthlyFixedCostsMinor, source: "POSTED_COMPANY_EXPENSE_JOURNALS", trailingDays: 90,
      definition: "Planning estimate from posted company expense journals. Enter a contribution margin to calculate scenario revenue; this does not change the ledger." };
  });
}

export async function exportCompanyJournalRegisterCsv(actor: VerifiedPlatformActor, period?: FinancePeriod,
  report: FinanceRegister | "profit-loss" = "transactions") {
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    if (report === "profit-loss") {
      if (!period) throw new CompanyFinanceError("Select a period.", 400, "INVALID_DATE_RANGE");
      const rows = await financeStatement(tx, period);
      return financeCsv(["From", "Through", "Currency", "Posted income minor", "Posted expenses minor", "Commission minor",
        "Recorded result minor", "Captured minor", "Refunded minor", "Net collections minor", "Open balance on period invoices minor"],
        rows.map((row) => [period.from, period.through, row.currency, row.income, row.expenses, row.commissions,
          row.result, row.collections, row.refunds, row.netCollections, row.receivables]));
    }
    if (!period && report !== "transactions") throw new CompanyFinanceError("Select a period.", 400, "INVALID_DATE_RANGE");
    const rows = await tx.$queryRaw<FinanceRow[]>(Prisma.sql`SELECT * FROM (${registerSource(report, period)}) r
      ORDER BY date DESC, id DESC LIMIT 100001`);
    if (rows.length > 100000) throw new CompanyFinanceError("Choose a shorter period to export at most 100,000 rows.", 422, "EXPORT_TOO_LARGE");
    if (report === "transactions") {
      return financeCsv(["Journal number","Date","Type","Description","Currency","Debit minor units","Credit minor units","Status"],
        rows.map((r) => [r.reference, dateOnly(r.date), r.category, r.description, r.currency, r.debit, r.credit, r.status]));
    }
    if (report === "receivables") {
      return financeCsv(["Invoice","Issued","Due","School","School code","Status","Currency","Total minor","Paid minor","Outstanding minor"],
        rows.map((r) => [r.reference, dateOnly(r.date), r.due ? dateOnly(r.due) : "", r.description, r.category, r.status,
          r.currency, r.debit, r.credit, r.amount]));
    }
    return financeCsv(["Journal number","Date","Category","Description","Status","Currency","Amount minor","Due"],
      rows.map((r) => [r.reference, dateOnly(r.date), r.category, r.description, r.status, r.currency, r.amount, r.due ? dateOnly(r.due) : ""]));
  });
}

export async function listCompanyPayrolls(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    return tx.$queryRaw<Array<{ id: string; payrollReference: string; payPeriodStart: Date; payPeriodEnd: Date; currency: string;
      status: string; totalMinor: string; paymentCount: bigint; pendingCount: bigint }>>`
      SELECT payroll.id, payroll.payroll_reference AS "payrollReference", payroll.pay_period_start AS "payPeriodStart",
        payroll.pay_period_end AS "payPeriodEnd", payroll.currency, payroll.status, payroll.total_minor AS "totalMinor",
        count(payment.id) AS "paymentCount", count(payment.id) FILTER (WHERE payment.payment_status = 'PENDING') AS "pendingCount"
      FROM company_payrolls payroll LEFT JOIN company_salary_payments payment ON payment.payroll_id = payroll.id
      GROUP BY payroll.id ORDER BY payroll.pay_period_end DESC, payroll.created_at DESC`;
  });
}

export async function listCompanySalaryPayments(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    return tx.$queryRaw<Array<{ id: string; payrollReference: string; payrollStatus: string; employeeCode: string; employeeName: string;
      currency: string; amountMinor: string; paymentStatus: string; paymentReference: string | null }>>`
      SELECT payment.id, payroll.payroll_reference AS "payrollReference", payroll.status AS "payrollStatus",
        employee.employee_code AS "employeeCode", employee.full_name AS "employeeName", payment.currency,
        payment.amount_minor AS "amountMinor", payment.payment_status AS "paymentStatus", payment.payment_reference AS "paymentReference"
      FROM company_salary_payments payment JOIN company_payrolls payroll ON payroll.id = payment.payroll_id
      JOIN company_employees employee ON employee.id = payment.employee_id
      ORDER BY payroll.pay_period_end DESC, employee.full_name`;
  });
}

export async function createCompanyPayrollDraft(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = payrollSchema.safeParse(input);
  if (!parsed.success) throw new CompanyFinanceError("Enter a valid salary period and currency.", 400, "INVALID_INPUT");
  const data = parsed.data;
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor, true);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`company-payroll:${data.payPeriodStart}:${data.payPeriodEnd}:${data.currency}`}, 0))`;
    const [existing] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM company_payrolls
      WHERE idempotency_key = ${data.idempotencyKey} OR (pay_period_start = ${data.payPeriodStart}::date AND
        pay_period_end = ${data.payPeriodEnd}::date AND currency = ${data.currency}) LIMIT 1`;
    if (existing) return { id: existing.id, duplicate: true };
    const periodId = await ensureOpenPeriod(tx, data.payPeriodEnd);
    const salaries = await tx.$queryRaw<Array<{ employeeId: string; fullName: string; amountMinor: string }>>`
      SELECT employee.id AS "employeeId", employee.full_name AS "fullName",
        round(compensation.base_salary_minor::numeric *
          (LEAST(COALESCE(employee.left_on, ${data.payPeriodEnd}::date), ${data.payPeriodEnd}::date) -
           GREATEST(employee.joined_on, ${data.payPeriodStart}::date) + 1)::numeric /
          (${data.payPeriodEnd}::date - ${data.payPeriodStart}::date + 1), 0)::text AS "amountMinor"
      FROM company_employees employee JOIN LATERAL (
        SELECT base_salary_minor FROM company_employee_compensation
        WHERE employee_id = employee.id AND currency = ${data.currency} AND effective_from <= ${data.payPeriodEnd}::date
          AND (effective_to IS NULL OR effective_to >= ${data.payPeriodStart}::date)
        ORDER BY effective_from DESC LIMIT 1
      ) compensation ON true
      WHERE employee.employment_status = 'ACTIVE' AND employee.joined_on <= ${data.payPeriodEnd}::date
        AND (employee.left_on IS NULL OR employee.left_on >= ${data.payPeriodStart}::date)
        AND round(compensation.base_salary_minor::numeric *
          (LEAST(COALESCE(employee.left_on, ${data.payPeriodEnd}::date), ${data.payPeriodEnd}::date) -
           GREATEST(employee.joined_on, ${data.payPeriodStart}::date) + 1)::numeric /
          (${data.payPeriodEnd}::date - ${data.payPeriodStart}::date + 1), 0) >= 1
      ORDER BY employee.employee_code`;
    if (!salaries.length) throw new CompanyFinanceError("No active company employees have compensation in this currency and pay period.", 409, "NO_ELIGIBLE_EMPLOYEES");
    const total = salaries.reduce((sum, item) => sum + BigInt(item.amountMinor), 0n);
    if (total > 9_223_372_036_854_775_807n) throw new CompanyFinanceError("The payroll total exceeds the supported amount.", 400, "AMOUNT_TOO_LARGE");
    const [payroll] = await tx.$queryRaw<Array<{ id: string }>>`INSERT INTO company_payrolls
      (payroll_reference, period_id, pay_period_start, pay_period_end, currency, total_minor, idempotency_key, created_by)
      VALUES (${`ARC-PY-${randomUUID().slice(0, 8).toUpperCase()}`}, ${periodId}::uuid, ${data.payPeriodStart}::date,
        ${data.payPeriodEnd}::date, ${data.currency}, ${total.toString()}, ${data.idempotencyKey}, ${actor.platformMembershipId!}::uuid)
      RETURNING id`;
    if (!payroll) throw new CompanyFinanceError("The salary batch could not be prepared.", 503, "PERSISTENCE_UNAVAILABLE");
    for (const item of salaries) {
      await tx.$executeRaw`INSERT INTO company_salary_payments
        (payroll_id, employee_id, currency, amount_minor, idempotency_key, created_by)
        VALUES (${payroll.id}::uuid, ${item.employeeId}::uuid, ${data.currency}, ${item.amountMinor},
          ${`salary:${payroll.id}:${item.employeeId}`}, ${actor.platformMembershipId!}::uuid)`;
    }
    await writeFinanceAudit(tx, actor, "company_payroll.draft_created", "CompanyPayroll", payroll.id,
      { currency: data.currency, totalMinor: total.toString(), employees: String(salaries.length) });
    return { id: payroll.id, duplicate: false };
  });
}

export async function approveCompanyPayroll(actor: VerifiedPlatformActor, payrollId: string, reason: unknown) {
  const id = z.uuid().safeParse(payrollId);
  const parsedReason = z.string().trim().min(5).max(500).safeParse(reason);
  if (!id.success || !parsedReason.success) throw new CompanyFinanceError("Enter a decision reason for this salary batch.", 400, "INVALID_INPUT");
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor, true);
    const [payroll] = await tx.$queryRaw<Array<{ status: string; periodId: string; payPeriodEnd: Date; currency: string; totalMinor: string }>>`
      SELECT status, period_id AS "periodId", pay_period_end AS "payPeriodEnd", currency, total_minor AS "totalMinor"
      FROM company_payrolls WHERE id = ${id.data}::uuid FOR UPDATE`;
    if (!payroll) throw new CompanyFinanceError("The salary batch was not found.", 404, "NOT_FOUND");
    if (payroll.status === "APPROVED") return { id: id.data, duplicate: true };
    if (payroll.status !== "DRAFT") throw new CompanyFinanceError("Only a salary draft can be approved.", 409, "INVALID_STATUS");
    const journal = await postJournal(tx, { periodId: payroll.periodId, date: dateOnly(payroll.payPeriodEnd), currency: payroll.currency,
      type: "SALARY_ACCRUAL", description: `Salary accrual · ${dateOnly(payroll.payPeriodEnd)}`,
      sourceReference: `salary-accrual:${id.data}`, idempotencyKey: `salary-accrual:${id.data}`,
      actorMembershipId: actor.platformMembershipId!, lines: [
        { code: "COMPANY_SALARY_EXPENSE", debit: payroll.totalMinor, credit: "0", description: "Approved employee salary accrual" },
        { code: "COMPANY_PAYABLE", debit: "0", credit: payroll.totalMinor, description: "Approved salary payable" },
      ] });
    await tx.$executeRaw`UPDATE company_payrolls SET status = 'APPROVED', journal_id = ${journal.id}::uuid WHERE id = ${id.data}::uuid`;
    await writeFinanceAudit(tx, actor, "company_payroll.approved", "CompanyPayroll", id.data, { reason: parsedReason.data });
    return { id: id.data, duplicate: false };
  });
}

export async function recordCompanySalaryPayment(actor: VerifiedPlatformActor, salaryPaymentId: string, input: unknown) {
  const id = z.uuid().safeParse(salaryPaymentId);
  const parsed = salaryPaymentSchema.safeParse(input);
  if (!id.success || !parsed.success) throw new CompanyFinanceError("Enter a valid salary payment reference and account.", 400, "INVALID_INPUT");
  const data = parsed.data;
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor, true);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`salary-payment:${data.idempotencyKey}`}, 0))`;
    const [duplicate] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM company_salary_payments WHERE idempotency_key = ${data.idempotencyKey} AND payment_status = 'PAID'`;
    if (duplicate) return { id: duplicate.id, duplicate: true };
    const [referenceUsed] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM company_salary_payments WHERE payment_reference = ${data.paymentReference}`;
    if (referenceUsed) throw new CompanyFinanceError("This bank or transfer reference has already been recorded.", 409, "PAYMENT_REFERENCE_EXISTS");
    const [payment] = await tx.$queryRaw<Array<{ id: string; employeeId: string; payrollId: string; amountMinor: string; currency: string; paymentStatus: string; description: string; payrollStatus: string }>>`
      SELECT payment.id, payment.employee_id AS "employeeId", payment.payroll_id AS "payrollId", payment.amount_minor AS "amountMinor",
        payment.currency, payment.payment_status AS "paymentStatus", employee.full_name AS description, payroll.status AS "payrollStatus"
      FROM company_salary_payments payment JOIN company_employees employee ON employee.id = payment.employee_id
      JOIN company_payrolls payroll ON payroll.id = payment.payroll_id
      WHERE payment.id = ${id.data}::uuid FOR UPDATE OF payment, payroll`;
    if (!payment) throw new CompanyFinanceError("The salary payment was not found.", 404, "NOT_FOUND");
    if (payment.paymentStatus !== "PENDING" || payment.payrollStatus !== "APPROVED") throw new CompanyFinanceError("Approve the salary batch before recording a payment.", 409, "INVALID_STATUS");
    const [account] = await tx.$queryRaw<Array<{ id: string; currency: string; chartAccountCode: string }>>`
      SELECT financial.id, financial.currency, chart.account_code AS "chartAccountCode" FROM company_financial_accounts financial
      JOIN company_chart_of_accounts chart ON chart.id = financial.chart_account_id
      WHERE financial.id = ${data.financialAccountId}::uuid AND financial.active = true FOR SHARE OF financial`;
    if (!account || account.currency !== payment.currency) throw new CompanyFinanceError("Select an active company account in the salary currency.", 400, "CURRENCY_MISMATCH");
    const periodId = await ensureOpenPeriod(tx, data.paidAt);
    const journal = await postJournal(tx, { periodId, date: data.paidAt, currency: payment.currency, type: "SALARY_PAYMENT",
      description: `Salary payment · ${payment.description}`, sourceReference: `salary-payment:${id.data}`,
      idempotencyKey: `salary-payment:${id.data}`, actorMembershipId: actor.platformMembershipId!, lines: [
        { code: "COMPANY_PAYABLE", debit: payment.amountMinor, credit: "0", description: `Salary payable · ${payment.description}` },
        { code: account.chartAccountCode, financialAccountId: account.id, debit: "0", credit: payment.amountMinor, description: `Salary · ${payment.description}` },
      ] });
    await tx.$executeRaw`UPDATE company_salary_payments SET payment_status = 'PAID', financial_account_id = ${account.id}::uuid,
      payment_reference = ${data.paymentReference}, paid_at = ${data.paidAt}::date, journal_id = ${journal.id}::uuid,
      idempotency_key = ${data.idempotencyKey}
      WHERE id = ${payment.id}::uuid`;
    const [pending] = await tx.$queryRaw<Array<{ count: bigint }>>`SELECT count(*) AS count FROM company_salary_payments
      WHERE payroll_id = ${payment.payrollId}::uuid AND payment_status = 'PENDING'`;
    if (pending?.count === 0n) await tx.$executeRaw`UPDATE company_payrolls SET status = 'POSTED', posted_at = CURRENT_TIMESTAMP WHERE id = ${payment.payrollId}::uuid`;
    await writeFinanceAudit(tx, actor, "company_salary_payment.recorded", "CompanySalaryPayment", payment.id,
      { amountMinor: payment.amountMinor, currency: payment.currency, paymentReference: data.paymentReference });
    return { id: payment.id, duplicate: false };
  });
}

export async function payCompanyExpense(actor: VerifiedPlatformActor, expenseId: string, input: unknown) {
  const id = z.uuid().safeParse(expenseId);
  const parsed = payExpenseSchema.safeParse(input);
  if (!id.success || !parsed.success) throw new CompanyFinanceError("Enter a valid expense payment.", 400, "INVALID_INPUT");
  const data = parsed.data;
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor, true);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`expense-payment:${data.idempotencyKey}`}, 0))`;
    const [duplicate] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM company_expense_payments WHERE idempotency_key = ${data.idempotencyKey}`;
    if (duplicate) return { id: duplicate.id, duplicate: true };
    const [expense] = await tx.$queryRaw<Array<{ id: string; amountMinor: string; currency: string; paymentStatus: string; description: string; expenseDate: Date }>>`
      SELECT id, amount_minor AS "amountMinor", currency, payment_status AS "paymentStatus", description, expense_date AS "expenseDate"
      FROM company_expenses WHERE id = ${id.data}::uuid FOR UPDATE`;
    if (!expense) throw new CompanyFinanceError("The company expense was not found.", 404, "NOT_FOUND");
    if (data.paidAt < dateOnly(expense.expenseDate)) throw new CompanyFinanceError("The payment date cannot precede the expense.", 400, "INVALID_PAYMENT_DATE");
    const [vendorBill] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM company_vendor_bills WHERE expense_id = ${id.data}::uuid`;
    if (vendorBill) throw new CompanyFinanceError("Record this bill payment from the vendor register.", 409, "VENDOR_BILL_PAYMENT_REQUIRED");
    if (expense.paymentStatus !== "UNPAID") throw new CompanyFinanceError("This expense has already been paid.", 409, "ALREADY_PAID");
    const [account] = await tx.$queryRaw<Array<{ id: string; currency: string; chartAccountCode: string }>>`
      SELECT financial.id, financial.currency, chart.account_code AS "chartAccountCode"
      FROM company_financial_accounts financial JOIN company_chart_of_accounts chart ON chart.id = financial.chart_account_id
      WHERE financial.id = ${data.financialAccountId}::uuid AND financial.active = true FOR SHARE OF financial`;
    if (!account) throw new CompanyFinanceError("Select an active company bank or cash account.", 400, "FINANCIAL_ACCOUNT_REQUIRED");
    if (account.currency !== expense.currency) throw new CompanyFinanceError("The account currency must match the expense currency.", 400, "CURRENCY_MISMATCH");
    const periodId = await ensureOpenPeriod(tx, data.paidAt);
    const journal = await postJournal(tx, { periodId, date: data.paidAt, currency: expense.currency, type: "EXPENSE_PAYMENT",
      description: `Payment for ${expense.description}`, sourceReference: `company-expense-payment:${data.idempotencyKey}`,
      idempotencyKey: `company-expense-payment:${data.idempotencyKey}`, actorMembershipId: actor.platformMembershipId!, lines: [
        { code: "COMPANY_PAYABLE", debit: expense.amountMinor, credit: "0", description: expense.description },
        { code: account.chartAccountCode, financialAccountId: account.id, debit: "0", credit: expense.amountMinor, description: expense.description },
      ] });
    const [payment] = await tx.$queryRaw<Array<{ id: string }>>`INSERT INTO company_expense_payments
      (expense_id, financial_account_id, journal_id, idempotency_key, amount_minor, paid_at, created_by)
      VALUES (${expense.id}::uuid, ${account.id}::uuid, ${journal.id}::uuid, ${data.idempotencyKey},
        ${expense.amountMinor}, ${data.paidAt}::date, ${actor.platformMembershipId!}::uuid) RETURNING id`;
    await tx.$executeRaw`UPDATE company_expenses SET payment_status = 'PAID', financial_account_id = ${account.id}::uuid WHERE id = ${expense.id}::uuid`;
    await writeFinanceAudit(tx, actor, "company_expense.paid", "CompanyExpense", expense.id,
      { amountMinor: expense.amountMinor, currency: expense.currency, financialAccountId: account.id });
    return { id: payment.id, duplicate: false };
  });
}

async function writeFinanceAudit(tx: Prisma.TransactionClient, actor: VerifiedPlatformActor, action: string, entityKind: string, entityId: string, metadata: Record<string, string>) {
  await tx.$executeRaw`INSERT INTO company_financial_audit_logs (actor_membership_id, action, entity_kind, entity_id, metadata)
    VALUES (${actor.platformMembershipId!}::uuid, ${action}, ${entityKind}, ${entityId}::uuid, ${JSON.stringify(metadata)}::jsonb)`;
}

export async function getCompanyFinancialCalendar(actor: VerifiedPlatformActor, from?: string | null, through?: string | null) {
  const range = parseDateRange(from, through);
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    const [taxRows, vendorRows, recurringRows, periodRows] = await Promise.all([
      tx.$queryRaw<Array<{ id: string; date: Date; title: string; currency: string; amountMinor: string | null; status: string }>>`
        SELECT id, due_date AS date, tax_kind || ' · ' || tax_period AS title, currency, amount_minor AS "amountMinor", status
        FROM company_tax_records WHERE due_date BETWEEN ${range.from}::date AND ${range.through}::date AND status IN ('DRAFT','DUE')`,
      tx.$queryRaw<Array<{ id: string; date: Date; title: string; currency: string; amountMinor: string; status: string }>>`
        SELECT bill.id, bill.due_date AS date, vendor.name || ' · ' || bill.vendor_invoice_number AS title,
          bill.currency, (bill.total_minor::numeric - bill.paid_minor::numeric)::text AS "amountMinor", bill.status
        FROM company_vendor_bills bill JOIN company_vendors vendor ON vendor.id = bill.vendor_id
        WHERE bill.due_date BETWEEN ${range.from}::date AND ${range.through}::date AND bill.status IN ('OPEN','PARTIALLY_PAID')`,
      tx.$queryRaw<Array<{ id: string; date: Date; title: string; currency: string; amountMinor: string; status: string }>>`
        SELECT id, next_due_date AS date, name AS title, currency, amount_minor AS "amountMinor", 'SCHEDULED' AS status
        FROM company_recurring_expenses WHERE active = true AND next_due_date BETWEEN ${range.from}::date AND ${range.through}::date`,
      tx.$queryRaw<Array<{ id: string; date: Date; title: string; currency: string; amountMinor: string | null; status: string }>>`
        SELECT id, end_date AS date, name AS title, '' AS currency, NULL::text AS "amountMinor", status
        FROM company_financial_periods WHERE end_date BETWEEN ${range.from}::date AND ${range.through}::date`,
    ]);
    const events = [
      ...taxRows.map((row) => ({ ...row, kind: "TAX_DUE", href: "/admin/finance/taxes" })),
      ...vendorRows.map((row) => ({ ...row, kind: "VENDOR_BILL_DUE", href: "/admin/finance/payables" })),
      ...recurringRows.map((row) => ({ ...row, kind: "RECURRING_EXPENSE", href: "/admin/finance/recurring" })),
      ...periodRows.map((row) => ({ ...row, kind: "FINANCIAL_PERIOD_END", href: "/admin/finance/periods" })),
    ].map((row) => ({ ...row, date: dateOnly(row.date) })).sort((left, right) => left.date.localeCompare(right.date) || left.title.localeCompare(right.title));
    return { range, events };
  });
}

export async function listCompanyFinancialAuditHistory(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, async (tx) => {
    await requireFinancePermission(tx, actor);
    const rows = await tx.$queryRaw<Array<{ id: string; actorMembershipId: string; action: string; entityKind: string;
      entityId: string | null; metadata: unknown; createdAt: Date }>>`
      SELECT id, actor_membership_id AS "actorMembershipId", action, entity_kind AS "entityKind", entity_id AS "entityId",
        metadata, created_at AS "createdAt"
      FROM company_financial_audit_logs ORDER BY created_at DESC, id DESC LIMIT 200`;
    return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
  });
}
