import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { formatBillingAmount } from "@/features/platform/billing-format";
import { CompanyFinanceError, getCompanyFinanceOverview, listCompanyCashMovements } from "@/server/platform/company-finance.service";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

export default async function CompanyCashFlowPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  try {
    const [finance, movements] = await Promise.all([getCompanyFinanceOverview(actor), listCompanyCashMovements(actor)]);
    return <PageContainer className="space-y-5"><PageHeader title="Company cash flow" description="Recorded bank and cash account movements, with current balances derived from posted journals." />
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{finance.accounts.length ? finance.accounts.map((account) => <Card key={account.id}><CardHeader><CardTitle>{account.name}</CardTitle></CardHeader><CardContent><p className="text-xs text-muted-foreground">{account.accountKind} · {account.currency}</p><p className="mt-2 text-xl font-semibold tabular-nums">{formatBillingAmount(account.currency, account.balanceMinor)}</p></CardContent></Card>) : <Card><CardContent className="pt-5"><p className="text-sm text-muted-foreground">Add a company bank or cash account to track recorded cash movements.</p></CardContent></Card>}</section>
      <Card><CardHeader><CardTitle>Recorded cash movements</CardTitle></CardHeader><CardContent>
        {movements.items.length ? <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-sm"><thead className="sticky top-0 bg-card"><tr className="border-b"><th className="py-2 pr-3">Date</th><th className="py-2 pr-3">Account</th><th className="py-2 pr-3">Journal</th><th className="py-2 pr-3">Description</th><th className="py-2 text-right">Money in</th><th className="py-2 text-right">Money out</th></tr></thead><tbody>{movements.items.map((movement) => <tr key={movement.id} className="border-b last:border-0"><td className="py-2 pr-3">{movement.journalDate}</td><td className="py-2 pr-3">{movement.accountName}</td><td className="py-2 pr-3">{movement.journalNumber}</td><td className="py-2 pr-3">{movement.description}</td><td className="py-2 text-right tabular-nums">{BigInt(movement.debitMinor) > 0n ? formatBillingAmount(movement.currency, movement.debitMinor) : "—"}</td><td className="py-2 text-right tabular-nums">{BigInt(movement.creditMinor) > 0n ? formatBillingAmount(movement.currency, movement.creditMinor) : "—"}</td></tr>)}</tbody></table></div> : <p className="text-sm text-muted-foreground">No posted company bank or cash movements are recorded.</p>}
      </CardContent></Card>
      <p className="text-xs text-muted-foreground">Captured school subscription payments are shown in billing reports but are not treated as a company bank deposit until settlement is reconciled to a recorded account.</p>
    </PageContainer>;
  } catch (error) { if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />; throw error; }
}
