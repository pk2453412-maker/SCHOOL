import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { CompanyRecordAction } from "@/features/platform/company-workflow-form";
import { CompanySalaryPaymentForm } from "@/features/platform/company-finance-record-form";
import { ControlField, SchoolControlForm } from "@/features/platform/school-control-form";
import { formatBillingAmount } from "@/features/platform/billing-format";
import { CompanyFinanceError, getCompanyFinanceOverview, listCompanyPayrolls, listCompanySalaryPayments } from "@/server/platform/company-finance.service";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { randomUUID } from "node:crypto";

export const dynamic = "force-dynamic";

export default async function CompanySalaryManagementPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  try {
    const [finance, payrolls, payments] = await Promise.all([getCompanyFinanceOverview(actor), listCompanyPayrolls(actor), listCompanySalaryPayments(actor)]);
    const idempotencyKey = randomUUID();
    return <PageContainer className="space-y-5"><PageHeader title="Company salary management" description="Prepare salary accruals and record completed payments using an existing bank reference. No transfers are initiated here." />
      <Card><CardHeader><CardTitle>Prepare monthly salary draft</CardTitle></CardHeader><CardContent>
        <SchoolControlForm endpoint="/api/platform/finance/salaries" label="Prepare salary draft" payload={{ currency: "INR", idempotencyKey }} reset fields={<>
          <ControlField name="payPeriodStart" label="Pay period starts" type="date" required />
          <ControlField name="payPeriodEnd" label="Pay period ends" type="date" required />
        </>} />
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Salary batches</CardTitle></CardHeader><CardContent>
        {payrolls.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="sticky top-0 bg-card"><tr className="border-b"><th className="py-2 pr-3">Period</th><th className="py-2 pr-3">Reference</th><th className="py-2 pr-3">Status</th><th className="py-2 pr-3">Payments</th><th className="py-2 text-right">Total</th><th className="py-2 pl-3">Action</th></tr></thead><tbody>{payrolls.map((payroll) => <tr key={payroll.id} className="border-b align-top last:border-0"><td className="py-2 pr-3">{payroll.payPeriodStart.toISOString().slice(0, 10)} – {payroll.payPeriodEnd.toISOString().slice(0, 10)}</td><td className="py-2 pr-3">{payroll.payrollReference}</td><td className="py-2 pr-3">{payroll.status}</td><td className="py-2 pr-3">{Number(payroll.paymentCount) - Number(payroll.pendingCount)} paid · {Number(payroll.pendingCount)} pending</td><td className="py-2 text-right tabular-nums">{formatBillingAmount(payroll.currency, payroll.totalMinor)}</td><td className="min-w-[250px] py-2 pl-3">{payroll.status === "DRAFT" && <CompanyRecordAction endpoint={`/api/platform/finance/salaries/${payroll.id}/approve`} title="Approve salary accrual" field="reason" />}</td></tr>)}</tbody></table></div> : <p className="text-sm text-muted-foreground">No salary batches have been prepared.</p>}
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Employee salary payment records</CardTitle></CardHeader><CardContent>
        {payments.length ? <div className="overflow-x-auto"><table className="w-full min-w-[860px] text-left text-sm"><thead className="sticky top-0 bg-card"><tr className="border-b"><th className="py-2 pr-3">Employee</th><th className="py-2 pr-3">Batch</th><th className="py-2 pr-3">Status</th><th className="py-2 text-right">Amount</th><th className="py-2 pl-3">Payment action</th></tr></thead><tbody>{payments.map((payment) => <tr key={payment.id} className="border-b align-top last:border-0"><td className="py-2 pr-3">{payment.employeeName}<span className="ml-2 text-xs text-muted-foreground">{payment.employeeCode}</span></td><td className="py-2 pr-3">{payment.payrollReference}</td><td className="py-2 pr-3">{payment.paymentStatus}{payment.paymentReference ? ` · ${payment.paymentReference}` : ""}</td><td className="py-2 text-right tabular-nums">{formatBillingAmount(payment.currency, payment.amountMinor)}</td><td className="min-w-[300px] py-2 pl-3">{payment.paymentStatus === "PENDING" && payment.payrollStatus === "APPROVED" && <CompanySalaryPaymentForm salaryPaymentId={payment.id} currency={payment.currency} accounts={finance.accounts} />}</td></tr>)}</tbody></table></div> : <p className="text-sm text-muted-foreground">No salary payment records.</p>}
      </CardContent></Card>
      <p className="text-xs text-muted-foreground">Salary is accrued to expense and payable when a batch is approved. A pending salary is marked paid only after an Admin supplies an existing bank reference.</p>
    </PageContainer>;
  } catch (error) { if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />; throw error; }
}
