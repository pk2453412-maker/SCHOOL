import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { formatBillingAmount } from "@/features/platform/billing-format";
import { CompanyFinanceError, listCompanyJournalRegister } from "@/server/platform/company-finance.service";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

export default async function CompanyFinancialTransactionsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  try {
    const result = await listCompanyJournalRegister(actor);
    return <PageContainer className="space-y-5"><PageHeader title="Company financial transactions" description="Posted double-entry journals from company-only records." />
      <Card><CardHeader><CardTitle>Journal register</CardTitle></CardHeader><CardContent>
        {result.items.length ? <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="sticky top-0 bg-card"><tr className="border-b"><th className="py-2 pr-3">Date</th><th className="py-2 pr-3">Reference</th><th className="py-2 pr-3">Type</th><th className="py-2 pr-3">Description</th><th className="py-2 pr-3">Status</th><th className="py-2 text-right">Debit</th><th className="py-2 text-right">Credit</th></tr></thead><tbody>{result.items.map((journal) => <tr key={journal.id} className="border-b last:border-0"><td className="py-2 pr-3">{journal.journalDate}</td><td className="py-2 pr-3">{journal.journalNumber}</td><td className="py-2 pr-3">{journal.journalType.replaceAll("_", " ")}</td><td className="py-2 pr-3">{journal.description}</td><td className="py-2 pr-3">{journal.status}</td><td className="py-2 text-right tabular-nums">{formatBillingAmount(journal.currency, journal.debitMinor)}</td><td className="py-2 text-right tabular-nums">{formatBillingAmount(journal.currency, journal.creditMinor)}</td></tr>)}</tbody></table></div> : <p className="text-sm text-muted-foreground">No company journals have been posted.</p>}
      </CardContent></Card>
    </PageContainer>;
  } catch (error) { if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />; throw error; }
}
