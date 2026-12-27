import Link from "next/link";
import { Download, SlidersHorizontal } from "lucide-react";
import { Button, PageContainer, PageHeader } from "@arclivo/ui";
import { exportHref, financeHref, type FinancePeriod, type FinanceView } from "./finance-period";

const views = [
  ["overview", "Overview"], ["income", "Income"], ["expenses", "Expenses"],
  ["receivables", "Receivables"], ["profit-loss", "Profit & loss"],
  ["transactions", "Transactions"], ["reports", "Reports"],
] as const;

export function InvalidFinanceFilters({ view }: { view: FinanceView }) {
  return <PageContainer>
    <PageHeader title="Check the report filters" description="Use valid dates in order and a three-letter currency code, or leave currency blank for all." />
    <Button asChild><Link href={financeHref(view)}>Reset to this month</Link></Button>
  </PageContainer>;
}

export function FinanceToolbar({ view, period }: { view: FinanceView; period: FinancePeriod }) {
  const report = view === "overview" || view === "reports" ? "profit-loss" : view;
  const input = "h-10 min-w-0 rounded-md border border-input bg-background px-3 text-sm font-normal text-foreground";
  return <div className="rounded-xl border border-border bg-card shadow-[var(--admin-shadow)]">
    <nav className="commercial-nav flex flex-wrap gap-x-1 border-b border-border px-3" aria-label="Finance reports">
      {views.map(([key, name]) => <Link key={key} aria-current={view === key ? "page" : undefined}
        href={financeHref(key, period)} prefetch={false}
        className="px-3 py-3 text-sm font-medium text-muted-foreground hover:bg-muted aria-[current=page]:text-primary">{name}</Link>)}
    </nav>
    <form key={financeHref(view, period)} method="get" action={financeHref(view)} className="flex flex-wrap items-end gap-3 p-4 text-xs font-medium text-muted-foreground">
      <label className="grid min-w-0 flex-[1_1_9rem] gap-1.5">From
        <input className={input} type="date" name="from" required defaultValue={period.from} />
      </label>
      <label className="grid min-w-0 flex-[1_1_9rem] gap-1.5">Through
        <input className={input} type="date" name="through" required defaultValue={period.through} />
      </label>
      <label className="grid min-w-0 flex-[1_1_7rem] gap-1.5">Currency
        <input className={input + " uppercase"} name="currency" pattern="[a-zA-Z]{3}" maxLength={3} placeholder="All" defaultValue={period.currency} />
      </label>
      <Button type="submit" className="h-10"><SlidersHorizontal size={15} /> Apply</Button>
      <Button variant="ghost" asChild className="h-10"><Link href={financeHref(view)}>This month</Link></Button>
      <Button variant="outline" className="h-10 text-foreground" asChild>
        <a href={exportHref(report, period)} download><Download size={16} />{view === "overview" || view === "reports" ? "Summary CSV" : "Export CSV"}</a>
      </Button>
    </form>
  </div>;
}
