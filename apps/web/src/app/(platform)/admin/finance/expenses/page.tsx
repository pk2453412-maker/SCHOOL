import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { CompanyExpensePaymentForm, CompanyFinanceRecordForm } from "@/features/platform/company-finance-record-form";
import { formatBillingAmount } from "@/features/platform/billing-format";
import { CompanyFinanceError, getCompanyFinanceOverview, listCompanyFinanceRecords } from "@/server/platform/company-finance.service";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

export default async function CompanyExpensesPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  try {
    const [overview, records] = await Promise.all([getCompanyFinanceOverview(actor), listCompanyFinanceRecords(actor, "EXPENSE")]);
    return <PageContainer className="space-y-5"><PageHeader title="Company expenses" description="Record company costs with balanced, auditable journal entries." />
      <CompanyFinanceRecordForm kind="EXPENSE" categories={overview.categories} accounts={overview.accounts} />
      <Card><CardHeader><CardTitle>Expense register</CardTitle></CardHeader><CardContent>
        {records.items.length ? <div className="overflow-x-auto"><table className="w-full min-w-[860px] text-left text-sm"><thead className="sticky top-0 bg-card"><tr className="border-b"><th className="py-2 pr-3">Date</th><th className="py-2 pr-3">Category</th><th className="py-2 pr-3">Description</th><th className="py-2 pr-3">Payment</th><th className="py-2 text-right">Amount</th><th className="py-2 pl-3">Action</th></tr></thead><tbody>{records.items.map((row) => <tr key={row.id} className="border-b align-top last:border-0"><td className="py-2 pr-3">{row.recordDate}</td><td className="py-2 pr-3">{row.category}</td><td className="py-2 pr-3">{row.description}</td><td className="py-2 pr-3">{row.paymentStatus}</td><td className="py-2 text-right tabular-nums">{formatBillingAmount(row.currency, row.amountMinor)}</td><td className="min-w-[220px] py-2 pl-3">{row.paymentStatus === "UNPAID" && <CompanyExpensePaymentForm expenseId={row.id} accounts={overview.accounts.filter((account) => account.currency === row.currency)} />}</td></tr>)}</tbody></table></div> : <p className="text-sm text-muted-foreground">No company expenses have been recorded.</p>}
      </CardContent></Card>
    </PageContainer>;
  } catch (error) { if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />; throw error; }
}
