import { FinanceToolbar, InvalidFinanceFilters } from "@/features/platform/finance-toolbar";
import { FinanceStatement } from "@/features/platform/finance-statement";
import { readFinancePeriod, financeHref, type FinanceParams } from "@/features/platform/finance-period";
import Link from "next/link";
import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { CompanyFinanceError, getCompanyFinanceOverview, getCompanyFinanceStatement } from "@/server/platform/company-finance.service";
import { PlatformBillingError, getPlatformBillingAnalytics } from "@/server/platform/platform-billing.service";
import { formatBillingAmount } from "@/features/platform/billing-format";

export const dynamic = "force-dynamic";

function totals(rows: Array<{ currency: string; amountMinor: string }>) {
  const values = new Map<string, bigint>();
  for (const row of rows) values.set(row.currency, (values.get(row.currency) ?? 0n) + BigInt(row.amountMinor));
  return [...values].map(([currency, amountMinor]) => ({ currency, amountMinor: amountMinor.toString() }));
}

function MoneyCard({ title, rows, description }: { title: string; rows: Array<{ currency: string; amountMinor: string }>; description?: string }) {
  const values = totals(rows);
  return <Card><CardHeader><CardTitle>{title}</CardTitle></CardHeader><CardContent className="space-y-1">
    {values.length ? values.map((row) => <p key={row.currency} className="break-words text-lg font-semibold tabular-nums">{formatBillingAmount(row.currency, row.amountMinor)}</p>) : <p className="text-2xl font-semibold">—</p>}
    {description && <p className="pt-1 text-xs text-muted-foreground">{description}</p>}
  </CardContent></Card>;
}

export default async function CompanyFinancePage({ searchParams }: { searchParams: Promise<FinanceParams> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const period = readFinancePeriod(await searchParams);
  if (!period) return <InvalidFinanceFilters view="overview" />;
  const matches = (row: { currency: string }) => !period.currency || row.currency === period.currency;
  let statement;
  let finance;
  let billing;
  try {
    [finance, billing, statement] = await Promise.all([
      getCompanyFinanceOverview(actor, period.from, period.through, period.currency),
      getPlatformBillingAnalytics(actor),
      getCompanyFinanceStatement(actor, period),
    ]);
  } catch (error) {
    if ((error instanceof CompanyFinanceError || error instanceof PlatformBillingError) && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
  const accounts = finance.accounts.filter(matches);
  return <PageContainer className="space-y-5">
    <PageHeader title="Company finance" description="Review the period’s recorded result, subscription cash activity and current balances." />
    <FinanceToolbar view="overview" period={period} />
    <FinanceStatement period={period} rows={statement} />
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-semibold">Current balances</h2>
      <p className="text-xs text-muted-foreground">All dates · filtered by currency only</p>
    </div>
    <section aria-label="Current balances" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <MoneyCard title="Monthly recurring revenue" rows={billing.recurringRevenue.mrr.filter(matches)} />
      <MoneyCard title="Total receivables" rows={finance.receivables.filter(matches)} description="All open subscription invoices." />
      <MoneyCard title="Company payables" rows={finance.payables.filter(matches)} description="Unpaid costs, vendor bills and salaries." />
      <MoneyCard title="Partner liability" rows={finance.partnerLiability.filter(matches)} description="Pending, available and reserved." />
    </section>
    <Card><CardHeader><CardTitle>Recorded bank and cash accounts</CardTitle></CardHeader><CardContent>
      {accounts.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{accounts.map((account) => <div key={account.id} className="rounded-lg border border-border p-3">
        <p className="font-medium">{account.name}</p><p className="text-xs text-muted-foreground">{account.accountKind} · {account.accountCode}</p>
        <p className="mt-2 text-lg font-semibold tabular-nums">{formatBillingAmount(account.currency, account.balanceMinor)}</p>
      </div>)}</div> : <p className="text-sm text-muted-foreground">No matching bank or cash accounts.</p>}
    </CardContent></Card>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-semibold">Recent income and expense records</h2>
      <Link className="text-sm text-primary hover:underline" href={financeHref("transactions", period)}>View journal</Link>
    </div>
    <Card className="divide-y divide-border">
      {finance.recent.filter(matches).map((row) => <div key={row.kind + row.id} className="flex flex-wrap items-center gap-3 p-4 text-sm">
        <span className="text-xs text-muted-foreground">{row.recordDate} · {row.kind}</span>
        <p className="mr-auto min-w-0 break-words">{row.description}</p>
        <strong className="tabular-nums">{formatBillingAmount(row.currency, row.amountMinor)}</strong>
      </div>)}
      {!finance.recent.some(matches) && <p className="p-5 text-sm text-muted-foreground">No matching records in this period.</p>}
    </Card>
  </PageContainer>;
}
