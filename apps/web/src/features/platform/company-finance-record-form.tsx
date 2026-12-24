import { randomUUID } from "node:crypto";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import { ControlField, SchoolControlForm } from "@/features/platform/school-control-form";

export function CompanyFinanceRecordForm({ kind, categories, accounts }: {
  kind: "INCOME" | "EXPENSE";
  categories: Array<{ id: string; name: string }>;
  accounts: Array<{ id: string; name: string; accountKind: string; currency: string }>;
}) {
  const idempotencyKey = randomUUID();
  const usableAccounts = accounts.filter((account) => account.currency === "INR");
  return <Card>
    <CardHeader><CardTitle>{kind === "INCOME" ? "Record company income" : "Record a company expense"}</CardTitle></CardHeader>
    <CardContent>
      <SchoolControlForm endpoint="/api/platform/finance/company-records" label={kind === "INCOME" ? "Post income" : "Post expense"}
        payload={{ kind, currency: "INR", idempotencyKey }} reset fields={<>
        <ControlField name="description" label="Description" required />
        {kind === "EXPENSE" && <ControlField name="categoryId" label="Expense category" required options={categories.map((item) => [item.id, item.name] as const)} />}
        <ControlField name="amountMinor" label="Amount in paise (₹1 = 100 paise)" type="text" required />
        <ControlField name={kind === "INCOME" ? "incomeDate" : "expenseDate"} label={kind === "INCOME" ? "Income date" : "Expense date"} type="date" required />
        {kind === "INCOME" ? <>
          <ControlField name="incomeKind" label="Income type" required options={["OTHER", "INTEREST", "REIMBURSEMENT"]} />
          <ControlField name="financialAccountId" label="Deposit account" required options={usableAccounts.map((item) => [item.id, `${item.name} · ${item.currency}`] as const)} />
        </> : <>
          <ControlField name="paymentStatus" label="Payment status" required options={[["UNPAID", "Unpaid (accounts payable)"], ["PAID", "Paid from bank or cash"]] as const} />
          <ControlField name="dueDate" label="Due date (optional)" type="date" />
          <ControlField name="financialAccountId" label="Paid from account (required if paid)" options={usableAccounts.map((item) => [item.id, `${item.name} · ${item.currency}`] as const)} />
        </>}
        <ControlField name="sourceReference" label="Source reference (optional)" />
      </>} />
      <p className="mt-3 text-xs text-muted-foreground">Entries post to the company ledger in an open financial period. Use a unique source reference when importing an existing record.</p>
    </CardContent>
  </Card>;
}

export function CompanyExpensePaymentForm({ expenseId, accounts }: { expenseId: string; accounts: Array<{ id: string; name: string; accountKind: string; currency: string }> }) {
  const idempotencyKey = randomUUID();
  return <SchoolControlForm endpoint={`/api/platform/finance/company-expenses/${expenseId}/pay`} label="Record payment"
    payload={{ idempotencyKey, paidAt: new Date().toISOString().slice(0, 10) }} fields={
      <ControlField name="financialAccountId" label="Paid from" required options={accounts.map((item) => [item.id, `${item.name} · ${item.currency}`] as const)} />
    } />;
}

export function CompanySalaryPaymentForm({ salaryPaymentId, currency, accounts }: {
  salaryPaymentId: string; currency: string; accounts: Array<{ id: string; name: string; accountKind: string; currency: string }>;
}) {
  const idempotencyKey = randomUUID();
  return <SchoolControlForm endpoint={`/api/platform/finance/salary-payments/${salaryPaymentId}/pay`} label="Record transfer"
    payload={{ idempotencyKey, paidAt: new Date().toISOString().slice(0, 10) }} fields={<>
      <ControlField name="financialAccountId" label="Paid from" required options={accounts.filter((item) => item.currency === currency).map((item) => [item.id, item.name] as const)} />
      <ControlField name="paymentReference" label="Existing transfer or bank reference" required />
    </>} />;
}

export function CompanyVendorPaymentForm({ billId, currency, accounts }: {
  billId: string; currency: string; accounts: Array<{ id: string; name: string; accountKind: string; currency: string }>;
}) {
  const idempotencyKey = randomUUID();
  return <SchoolControlForm endpoint={`/api/platform/finance/company-vendor-bills/${billId}/pay`} label="Record payment"
    payload={{ idempotencyKey, paidAt: new Date().toISOString().slice(0, 10) }} fields={<>
      <ControlField name="amountMinor" label="Amount in paise" type="text" required />
      <ControlField name="financialAccountId" label="Paid from" required options={accounts.filter((item) => item.currency === currency).map((item) => [item.id, item.name] as const)} />
      <ControlField name="paymentReference" label="Existing transfer or bank reference" required />
    </>} />;
}
