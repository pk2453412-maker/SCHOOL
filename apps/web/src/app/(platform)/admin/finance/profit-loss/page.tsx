import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { formatBillingAmount } from "@/features/platform/billing-format";
import { CompanyFinanceError, getCompanyFinanceOverview } from "@/server/platform/company-finance.service";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

function rows(values: Array<{ currency: string; amountMinor: string }>) {
  return values.length ? values.map((value) => <p key={value.currency} className="text-lg font-semibold tabular-nums">{formatBillingAmount(value.currency, value.amountMinor)}</p>) : <p className="text-sm text-muted-foreground">No posted entries.</p>;
}

export default async function CompanyProfitAndLossPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  try {
    const finance = await getCompanyFinanceOverview(actor);
    return <PageContainer className="space-y-5"><PageHeader title="Recorded company P&L" description={`Company journal entries · ${finance.range.from} to ${finance.range.through}`} />
      <section className="grid gap-4 lg:grid-cols-3">
        <Card><CardHeader><CardTitle>Recorded non-subscription income</CardTitle></CardHeader><CardContent>{rows(finance.income)}</CardContent></Card>
        <Card><CardHeader><CardTitle>Company expense journals</CardTitle></CardHeader><CardContent>{rows(finance.expenses)}</CardContent></Card>
        <Card><CardHeader><CardTitle>Partner commission expense</CardTitle></CardHeader><CardContent>{rows(finance.commissions)}</CardContent></Card>
      </section>
      <Card><CardHeader><CardTitle>Reporting coverage</CardTitle></CardHeader><CardContent className="space-y-2 text-sm text-muted-foreground">
        <p>{finance.definitions.profit}</p>
        <p>Subscription collections are available separately from billing and are not treated as recognized revenue in this report. Open invoices are receivables; they are not counted as collections.</p>
        <p>Salary, vendor, tax and infrastructure expenses appear only after their company records are entered or synchronized. School ERP fees, payroll, expenses and balances are excluded.</p>
      </CardContent></Card>
    </PageContainer>;
  } catch (error) { if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />; throw error; }
}
