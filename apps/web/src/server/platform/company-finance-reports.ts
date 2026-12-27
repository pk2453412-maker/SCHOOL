import { Prisma } from "@arclivo/database/client";
import type { FinancePeriod, FinanceRegister } from "@/features/platform/finance-period";

export type FinanceRow = {
  id: string; date: Date; reference: string; description: string; category: string; status: string;
  currency: string; debit: string; credit: string; amount: string; expenseId: string | null; due: Date | null;
};

function journalFilter(period?: FinancePeriod) {
  if (!period) return Prisma.empty;
  return Prisma.sql`AND j.journal_date BETWEEN ${period.from}::date AND ${period.through}::date
    AND (${period.currency} = '' OR j.currency = ${period.currency})`;
}

// Both the register and its export read one row per journal, including payroll and vendor accruals.
export function registerSource(report: FinanceRegister, period?: FinancePeriod) {
  if (report === "receivables" && period) {
    return Prisma.sql`
      SELECT b.id, (b.issue_date AT TIME ZONE 'UTC')::date AS date, b.invoice_number AS reference,
        s.name AS description, s.school_code AS category, b.status::text AS status, b.currency,
        b.total_minor::text AS debit, b.paid_minor::text AS credit,
        (b.total_minor::numeric - b.paid_minor::numeric)::text AS amount,
        NULL::uuid AS "expenseId", (b.due_date AT TIME ZONE 'UTC')::date AS due
      FROM billing_invoices b JOIN schools s ON b.school_id = s.id
      WHERE b.status IN ('ISSUED', 'PARTIALLY_PAID', 'OVERDUE')
        AND b.total_minor::numeric > b.paid_minor::numeric
        AND b.issue_date >= (${period.from}::date::timestamp AT TIME ZONE 'UTC')
        AND b.issue_date < ((${period.through}::date + 1)::timestamp AT TIME ZONE 'UTC')
        AND (${period.currency} = '' OR b.currency = ${period.currency})`;
  }
  if (report === "transactions") {
    return Prisma.sql`
      SELECT j.id, j.journal_date AS date, j.journal_number AS reference, j.description,
        j.journal_type::text AS category, j.status::text AS status, j.currency,
        COALESCE(sum(e.debit_minor::numeric),0)::text AS debit,
        COALESCE(sum(e.credit_minor::numeric),0)::text AS credit,
        '0' AS amount, NULL::uuid AS "expenseId", NULL::date AS due
      FROM company_financial_journals j LEFT JOIN company_financial_journal_entries e ON e.journal_id = j.id
      WHERE true ${journalFilter(period)} GROUP BY j.id`;
  }
  const income = report === "income";
  const joins = income ? Prisma.sql`LEFT JOIN company_incomes i ON i.journal_id = j.id`
    : Prisma.sql`LEFT JOIN company_expenses x ON x.journal_id = j.id
      LEFT JOIN company_expense_categories c ON c.id = x.category_id
      LEFT JOIN company_vendor_bills v ON v.expense_id = x.id`;
  const fields = income ? Prisma.sql`
    COALESCE(i.income_kind::text, j.journal_type::text) AS category, j.status::text AS status,
    NULL::uuid AS "expenseId", NULL::date AS due` : Prisma.sql`
    COALESCE(c.name, j.journal_type::text) AS category,
    COALESCE(v.status::text, x.payment_status::text, j.status::text) AS status,
    CASE WHEN v.id IS NULL AND x.payment_status = 'UNPAID' THEN x.id END AS "expenseId", x.due_date AS due`;
  return Prisma.sql`
    SELECT j.id, j.journal_date AS date, j.journal_number AS reference, j.description, j.currency,
      totals.debit::text AS debit, totals.credit::text AS credit,
      ((totals.credit - totals.debit) * ${income ? 1 : -1}::numeric)::text AS amount, ${fields}
    FROM company_financial_journals j
    JOIN (SELECT e.journal_id, sum(e.debit_minor::numeric) AS debit, sum(e.credit_minor::numeric) AS credit
          FROM company_financial_journal_entries e JOIN company_chart_of_accounts a ON a.id = e.account_id
          WHERE a.account_type = ${income ? "INCOME" : "EXPENSE"} GROUP BY e.journal_id) totals ON totals.journal_id = j.id
    ${joins}
    WHERE j.status = 'POSTED' ${journalFilter(period)}`;
}

type Totals = {
  currency: string; income: string; expenses: string; commissions: string; collections: string;
  refunds: string; receivables: string;
};

export async function financeStatement(tx: Prisma.TransactionClient, period: FinancePeriod) {
  const start = Prisma.sql`(${period.from}::date::timestamp AT TIME ZONE 'UTC')`;
  const end = Prisma.sql`((${period.through}::date + 1)::timestamp AT TIME ZONE 'UTC')`;
  const rows = await tx.$queryRaw<Totals[]>(Prisma.sql`
    WITH activity AS (
      SELECT currency, 'income' AS kind, amount::numeric AS value FROM (${registerSource("income", period)}) i
      UNION ALL SELECT currency, 'expenses', amount::numeric FROM (${registerSource("expenses", period)}) x
      UNION ALL SELECT currency, 'receivables', amount::numeric FROM (${registerSource("receivables", period)}) b
      UNION ALL SELECT t.currency, 'commissions', e.debit_minor::numeric - e.credit_minor::numeric
        FROM financial_ledger_entries e JOIN financial_ledger_accounts a ON a.id = e.account_id
        JOIN financial_ledger_transactions t ON t.id = e.transaction_id
        WHERE a.account_code = 'COMMISSION_EXPENSE' AND t.created_at >= ${start} AND t.created_at < ${end}
      UNION ALL SELECT currency, 'collections', amount_minor::numeric FROM billing_payments
        WHERE status IN ('CAPTURED','REFUNDED') AND reversed_at IS NULL AND captured_at >= ${start} AND captured_at < ${end}
      UNION ALL SELECT currency, 'refunds', amount_minor::numeric FROM billing_refunds
        WHERE status = 'COMPLETED' AND completed_at >= ${start} AND completed_at < ${end}
    )
    SELECT currency,
      COALESCE(sum(value) FILTER (WHERE kind='income'),0)::text AS income,
      COALESCE(sum(value) FILTER (WHERE kind='expenses'),0)::text AS expenses,
      COALESCE(sum(value) FILTER (WHERE kind='commissions'),0)::text AS commissions,
      COALESCE(sum(value) FILTER (WHERE kind='collections'),0)::text AS collections,
      COALESCE(sum(value) FILTER (WHERE kind='refunds'),0)::text AS refunds,
      COALESCE(sum(value) FILTER (WHERE kind='receivables'),0)::text AS receivables
    FROM activity WHERE (${period.currency} = '' OR currency = ${period.currency})
    GROUP BY currency ORDER BY currency`);
  return rows.map((row) => ({
    ...row,
    result: (BigInt(row.income) - BigInt(row.expenses) - BigInt(row.commissions)).toString(),
    netCollections: (BigInt(row.collections) - BigInt(row.refunds)).toString(),
  }));
}

export function financeCsv(headers: string[], rows: string[][]) {
  const cell = (value: string) => {
    const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(value) && !/^-\d+$/.test(value) ? "'" + value : value;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  return [headers.join(","), ...rows.map((row) => row.map(cell).join(","))].join("\r\n");
}
