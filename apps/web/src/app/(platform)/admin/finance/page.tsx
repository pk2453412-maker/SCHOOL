import Link from "next/link";
import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { CompanyFinanceError, getCompanyFinanceOverview } from "@/server/platform/company-finance.service";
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
    {values.length ? values.map((row) => <p key={row.currency} className="text-xl font-semibold tabular-nums">{formatBillingAmount(row.currency, row.amountMinor)}</p>) : <p className="text-2xl font-semibold">—</p>}
    {description && <p className="pt-1 text-xs text-muted-foreground">{description}</p>}
  </CardContent></Card>;
}

export default async function CompanyFinancePage({ searchParams }: { searchParams: Promise<{ from?: string; through?: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const params = await searchParams;
  let finance;
  let billing;
  try {
    [finance, billing] = await Promise.all([getCompanyFinanceOverview(actor, params.from, params.through), getPlatformBillingAnalytics(actor)]);
  } catch (error) {
    if ((error instanceof CompanyFinanceError || error instanceof PlatformBillingError) && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
  const netCollections = new Map<string, bigint>();
  for (const row of finance.collections) netCollections.set(row.currency, BigInt(row.amountMinor));
  for (const row of finance.refunds) netCollections.set(row.currency, (netCollections.get(row.currency) ?? 0n) - BigInt(row.amountMinor));
  const collectionRows = [...netCollections].map(([currency, amount]) => ({ currency, amountMinor: amount.toString() }));
  const mrr = billing.recurringRevenue.mrr;
  const links = [
    ["Revenue and subscriptions", "/admin/finance/revenue"], ["Income entries", "/admin/finance/income"],
    ["Expenses", "/admin/finance/expenses"], ["Company bank and cash accounts", "/admin/finance/accounts"],
    ["Partner commission ledger", "/admin/finance/commissions"], ["Invoices and receivables", "/admin/finance/receivables"],
    ["Financial reports and CSV exports", "/admin/finance/reports"],
    ["Forecasts and break-even", "/admin/finance/forecast"], ["Tax records", "/admin/finance/taxes"],
    ["Bank statement reconciliation", "/admin/finance/reconciliation"],
    ["Financial calendar", "/admin/finance/calendar"], ["Audit history", "/admin/finance/audit"],
    ["Cash flow", "/admin/finance/cash-flow"], ["Balance sheet", "/admin/finance/balance-sheet"], ["Transactions", "/admin/finance/transactions"],
  ] as const;
  return <PageContainer className="space-y-5">
    <PageHeader title="Company finance" description={`Recorded company finances · ${finance.range.from} to ${finance.range.through}`} />
    <section aria-label="Company finance summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <MoneyCard title="Company income recorded" rows={finance.income} description={finance.definitions.income} />
      <MoneyCard title="Company expenses recorded" rows={finance.expenses} description={finance.definitions.expenses} />
      <MoneyCard title="Subscription collections, net of completed refunds" rows={collectionRows} description={finance.definitions.collections} />
      <MoneyCard title="Partner commission accrued" rows={finance.commissions} description={finance.definitions.commissions} />
    </section>
    <form className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-4" method="get">
      <label className="grid gap-1 text-sm">From<input className="h-9 rounded-md border border-input bg-background px-3" name="from" type="date" defaultValue={finance.range.from} required /></label>
      <label className="grid gap-1 text-sm">Through<input className="h-9 rounded-md border border-input bg-background px-3" name="through" type="date" defaultValue={finance.range.through} required /></label>
      <button className="h-9 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground" type="submit">Apply range</button>
      <a className="text-sm underline" href="/admin/finance">This month</a>
    </form>
    <section aria-label="Recurring revenue" className="grid gap-4 sm:grid-cols-2">
      <MoneyCard title="Monthly recurring revenue" rows={mrr} description={billing.recurringRevenue.definition} />
      <MoneyCard title="Accounts receivable" rows={finance.receivables} description="Unpaid platform subscription invoices. These are not counted as cash collected." />
      <MoneyCard title="Company payables" rows={finance.payables} description="Unpaid company expenses and standalone vendor bills." />
      <MoneyCard title="Partner commission liability" rows={finance.partnerLiability} description="Pending, available and reserved partner ledger balances." />
    </section>
    <Card><CardHeader><CardTitle>Recorded bank and cash accounts</CardTitle></CardHeader><CardContent>
      {finance.accounts.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{finance.accounts.map((account) => <div key={account.id} className="rounded-lg border border-border p-3">
        <p className="font-medium">{account.name}</p><p className="text-xs text-muted-foreground">{account.accountKind} · {account.accountCode}</p>
        <p className="mt-2 text-lg font-semibold tabular-nums">{formatBillingAmount(account.currency, account.balanceMinor)}</p>
      </div>)}</div> : <p className="text-sm text-muted-foreground">No company cash or bank accounts have been recorded. Add only the account name, currency and last four digits.</p>}
    </CardContent></Card>
    <section aria-label="Finance quick links" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {links.map(([label, href]) => <Link key={href} href={href} className="rounded-lg border border-border bg-card px-4 py-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{label}</Link>)}
    </section>
    <Card><CardHeader><CardTitle>Recent company entries</CardTitle></CardHeader><CardContent>
      {finance.recent.length ? <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="sticky top-0 bg-card"><tr className="border-b"><th className="py-2 pr-3">Date</th><th className="py-2 pr-3">Type</th><th className="py-2 pr-3">Description</th><th className="py-2 text-right">Amount</th></tr></thead><tbody>{finance.recent.map((row) => <tr key={`${row.kind}:${row.id}`} className="border-b last:border-0"><td className="py-2 pr-3">{row.recordDate}</td><td className="py-2 pr-3">{row.kind}</td><td className="py-2 pr-3">{row.description}</td><td className="py-2 text-right tabular-nums">{formatBillingAmount(row.currency, row.amountMinor)}</td></tr>)}</tbody></table></div> : <p className="text-sm text-muted-foreground">No company income or expense journal entries in this period.</p>}
    </CardContent></Card>
    <p className="text-xs text-muted-foreground">{finance.definitions.profit} Company expenses, vendor bill costs and approved salary accruals appear from posted journals. Subscription revenue recognition, tax filing workflows and infrastructure or communication usage feeds are not synchronized here.</p>
  </PageContainer>;
}
