import Link from "next/link";
import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { CompanyReconciliationImport } from "@/features/platform/company-reconciliation-import";
import { CompanyFinanceError, getCompanyFinanceOverview, listCompanyBankStatements } from "@/server/platform/company-finance.service";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { formatBillingAmount } from "@/features/platform/billing-format";

export const dynamic = "force-dynamic";

export default async function CompanyFinancialReconciliationPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  try {
    const [finance, statements] = await Promise.all([getCompanyFinanceOverview(actor), listCompanyBankStatements(actor)]);
    return <PageContainer className="space-y-5">
      <PageHeader title="Bank statement reconciliation" description="Import a bank statement, verify its balance arithmetic and match exact unique lines to posted company journals." />
      <Card><CardHeader><CardTitle>Import bank statement</CardTitle></CardHeader><CardContent>
        {finance.accounts.length ? <CompanyReconciliationImport accounts={finance.accounts.map(({ id, name, currency }) => ({ id, name, currency }))} /> :
          <p className="text-sm text-muted-foreground">Add a company bank or cash account before importing statements.</p>}
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Imported statements</CardTitle></CardHeader><CardContent>
        {statements.length ? <div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left text-sm"><thead><tr className="border-b border-border text-xs text-muted-foreground"><th className="py-2 pr-3">Statement</th><th className="py-2 pr-3">Account</th><th className="py-2 pr-3">Period</th><th className="py-2 pr-3">Matched</th><th className="py-2 pr-3">Difference</th><th className="py-2">Status</th></tr></thead><tbody>
          {statements.map((statement) => <tr key={statement.id} className="border-b border-border/60"><td className="py-2 pr-3"><Link className="font-medium text-primary underline-offset-4 hover:underline" href={`/admin/finance/reconciliation/${statement.id}`}>{statement.statementReference}</Link></td><td className="py-2 pr-3">{statement.accountName} · {statement.currency}</td><td className="py-2 pr-3">{statement.startDate} – {statement.endDate}</td><td className="py-2 pr-3">{statement.matchedCount} matched · {statement.unmatchedCount} unmatched</td><td className="py-2 pr-3">{formatBillingAmount(statement.currency, statement.differenceMinor)}</td><td className="py-2">{statement.status}</td></tr>)}
        </tbody></table></div> : <p className="text-sm text-muted-foreground">No statements have been imported.</p>}
      </CardContent></Card>
      <p className="text-xs text-muted-foreground">Only unique exact matches by account, date, currency, amount and direction are automatic. Ambiguous rows require an Admin to choose a posted journal entry. A statement is complete only when every row matches and its closing balance equals the company ledger balance.</p>
    </PageContainer>;
  } catch (error) { if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />; throw error; }
}
