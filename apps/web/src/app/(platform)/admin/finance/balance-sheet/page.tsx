import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { formatBillingAmount } from "@/features/platform/billing-format";
import { CompanyFinanceError, getCompanyBalanceSheet } from "@/server/platform/company-finance.service";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

export default async function CompanyBalanceSheetPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  try {
    const report = await getCompanyBalanceSheet(actor);
    const lines = [...report.lines, ...report.currentEarnings.map((entry) => ({ currency: entry.currency, accountCode: "CURRENT_EARNINGS", name: "Current retained earnings", accountType: "EQUITY", amountMinor: entry.amountMinor }))];
    return <PageContainer className="space-y-5"><PageHeader title="Company balance sheet" description={`Posted company books through ${report.asOf}`} />
      <Card><CardHeader><CardTitle>Recorded balances by currency</CardTitle></CardHeader><CardContent>
        {lines.length ? <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="sticky top-0 bg-card"><tr className="border-b"><th className="py-2 pr-3">Type</th><th className="py-2 pr-3">Account</th><th className="py-2 pr-3">Code</th><th className="py-2 text-right">Balance</th></tr></thead><tbody>{lines.map((line) => <tr key={`${line.currency}:${line.accountCode}`} className="border-b last:border-0"><td className="py-2 pr-3">{line.accountType}</td><td className="py-2 pr-3">{line.name}</td><td className="py-2 pr-3">{line.accountCode}</td><td className="py-2 text-right tabular-nums">{formatBillingAmount(line.currency, line.amountMinor)}</td></tr>)}</tbody></table></div> : <p className="text-sm text-muted-foreground">No posted company journal balances are available.</p>}
        <p className="mt-4 text-xs text-muted-foreground">{report.definition}</p>
      </CardContent></Card>
    </PageContainer>;
  } catch (error) { if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />; throw error; }
}
