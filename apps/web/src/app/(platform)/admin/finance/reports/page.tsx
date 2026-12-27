import Link from "next/link";
import { ArrowUpRight, Download } from "lucide-react";
import { getEffectivePlatformPermissions } from "@arclivo/permissions/server";
import { AccessDeniedState, Card, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { exportHref, financeHref, readFinancePeriod, type FinanceParams } from "@/features/platform/finance-period";
import { FinanceToolbar, InvalidFinanceFilters } from "@/features/platform/finance-toolbar";

export const dynamic = "force-dynamic";

const reports = [
  ["profit-loss", "Recorded profit & loss", "Income less posted expenses and partner commissions, with separate subscription totals."],
  ["transactions", "Journal register", "All journal statuses with debit and credit totals, including drafts."],
  ["income", "Income", "Posted income by journal date, category and currency."],
  ["expenses", "Expenses", "Posted costs including payroll and vendor bills."],
  ["receivables", "Receivables", "Invoices issued during the period with a remaining balance today."],
] as const;

const resources = [
  ["cash-flow","Cash flow"], ["balance-sheet","Balance sheet"], ["revenue","SaaS revenue"], ["forecast","Forecasts"],
  ["calendar","Financial calendar"], ["audit","Audit history"], ["budgets","Budgets",true], ["taxes","Tax records",true],
  ["reconciliation","Bank reconciliation",true],
] as const;

export default async function CompanyFinancialReportsPage({ searchParams }: { searchParams: Promise<FinanceParams> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const grants = await getEffectivePlatformPermissions(actor);
  const keys = new Set(grants.filter((grant) => grant.scopes.includes("PLATFORM")).map((grant) => grant.permissionKey));
  if (!keys.has("platform.billing.invoices.view")) return <AccessDeniedState />;
  const period = readFinancePeriod(await searchParams);
  if (!period) return <InvalidFinanceFilters view="reports" />;
  return <PageContainer className="space-y-5">
    <PageHeader title="Financial reports" description="Open a report or download all matching records across pages. CSV amounts use minor currency units, such as paise for INR." />
    <FinanceToolbar view="reports" period={period} />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {reports.map(([view, name, detail]) => <Card key={view} className="flex flex-col gap-3 p-5">
        <h2 className="font-semibold">{name}</h2>
        <p className="mb-3 text-sm text-muted-foreground">{detail}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-sm font-medium text-primary">
          <Link className="inline-flex items-center gap-1 hover:underline" href={financeHref(view, period)}>Open report <ArrowUpRight size={15} /></Link>
          <a className="inline-flex items-center gap-1 hover:underline" href={exportHref(view, period)} download><Download size={15} /> Download CSV</a>
        </div>
      </Card>)}
    </div>
    <p className="text-xs text-muted-foreground">Exports over 100,000 records require a shorter period. School ERP finance data is excluded.</p>
    <h2 className="font-semibold">Other reports with independent filters</h2>
    <div className="flex flex-wrap gap-3">
      {resources.map(([path, label, manage]) => (!manage || keys.has("platform.finance.manage")) &&
        <Link key={path} className="rounded-lg border border-border bg-card px-3 py-2 text-sm hover:bg-muted" href={"/admin/finance/" + path}>{label}</Link>)}
    </div>
  </PageContainer>;
}
