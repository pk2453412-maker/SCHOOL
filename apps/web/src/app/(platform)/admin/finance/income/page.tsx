import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { CompanyFinanceRecordForm } from "@/features/platform/company-finance-record-form";
import { formatBillingAmount } from "@/features/platform/billing-format";
import { CompanyFinanceError, getCompanyFinanceOverview, listCompanyFinanceRecords } from "@/server/platform/company-finance.service";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

export default async function CompanyIncomePage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  try {
    const [overview, records] = await Promise.all([getCompanyFinanceOverview(actor), listCompanyFinanceRecords(actor, "INCOME")]);
    return <PageContainer className="space-y-5"><PageHeader title="Company income" description="Record genuine non-subscription income and its company deposit account." />
      <CompanyFinanceRecordForm kind="INCOME" categories={overview.categories} accounts={overview.accounts} />
      <Card><CardHeader><CardTitle>Income register</CardTitle></CardHeader><CardContent>
        {records.items.length ? <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="sticky top-0 bg-card"><tr className="border-b"><th className="py-2 pr-3">Date</th><th className="py-2 pr-3">Type</th><th className="py-2 pr-3">Description</th><th className="py-2 text-right">Amount</th></tr></thead><tbody>{records.items.map((row) => <tr key={row.id} className="border-b last:border-0"><td className="py-2 pr-3">{row.recordDate}</td><td className="py-2 pr-3">{row.category}</td><td className="py-2 pr-3">{row.description}</td><td className="py-2 text-right tabular-nums">{formatBillingAmount(row.currency, row.amountMinor)}</td></tr>)}</tbody></table></div> : <p className="text-sm text-muted-foreground">No company income entries have been recorded.</p>}
      </CardContent></Card>
    </PageContainer>;
  } catch (error) { if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />; throw error; }
}
