import { randomUUID } from "node:crypto";
import { ControlField, SchoolControlForm } from "@/features/platform/school-control-form";

export function CompanyExpensePaymentForm({ expenseId, accounts }: { expenseId: string; accounts: Array<{ id: string; name: string; accountKind: string; currency: string }> }) {
  const idempotencyKey = randomUUID();
  return <SchoolControlForm endpoint={`/api/platform/finance/company-expenses/${expenseId}/pay`} label="Record payment"
    payload={{ idempotencyKey }} fields={<>
      <ControlField name="paidAt" label="Payment date" type="date" required value={new Date().toISOString().slice(0, 10)} />
      <ControlField name="financialAccountId" label="Paid from" required options={accounts.map((item) => [item.id, `${item.name} · ${item.currency}`] as const)} />
    </>} />;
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
