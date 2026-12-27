import Link from "next/link";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { AccessDeniedState, Badge, Card, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { CompanyFinanceError, getCompanyFinanceOverview, getFinanceRegister } from "@/server/platform/company-finance.service";
import { formatBillingAmount, formatBillingDate, parseBillingPage } from "./billing-format";
import { CompanyExpensePaymentForm } from "./company-finance-record-form";
import { FinanceEntry } from "./finance-entry";
import { FinanceToolbar, InvalidFinanceFilters } from "./finance-toolbar";
import { financeHref, readFinancePeriod, type FinanceParams, type FinanceRegister } from "./finance-period";
import { PlatformBillingPagination } from "./PlatformBillingPagination";

const labels = {
  income: ["Company income", "Posted income by journal date. Subscription collections are tracked separately."],
  expenses: ["Company expenses", "Posted costs include vendor bills and payroll accruals. Settling a payable does not add a second expense."],
  transactions: ["Journal register", "Review debit and credit totals for each company journal. Only posted entries contribute to the recorded result."],
  receivables: ["Subscription receivables", "Current unpaid balances for invoices issued in the selected period. Earlier invoices appear when you extend the start date."],
};

export async function FinanceRegisterPage({ view, searchParams }: { view: FinanceRegister; searchParams: Promise<FinanceParams> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const params = await searchParams;
  const period = readFinancePeriod(params);
  if (!period) return <InvalidFinanceFilters view={view} />;
  const page = parseBillingPage(params.page);
  const journal = view === "transactions";
  const invoices = view === "receivables";
  const basePath = financeHref(view, period);
  const [title, description] = labels[view];
  let result, options;
  try {
    const manage = !journal && !invoices ? await authorizePlatformPermission({ actor, permission: "platform.finance.manage" }) : null;
    [result, options] = await Promise.all([
      getFinanceRegister(actor, view, period, page),
      manage?.allowed && manage.scope === "PLATFORM" ? getCompanyFinanceOverview(actor, period.from, period.through) : null,
    ]);
  } catch (error) {
    if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
  return <PageContainer className="space-y-5">
    <PageHeader title={title} description={description} />
    <FinanceToolbar view={view} period={period} />
    {options && (view === "income" || view === "expenses") && <FinanceEntry key={basePath} kind={view}
      accounts={options.accounts.map(({ id, name, currency }) => ({ id, name, currency }))}
      categories={options.categories} currency={period.currency} date={period.through} />}
    {result.totals.length > 0 && <div className="grid gap-3">
      {result.totals.map((row) => <section className="flex flex-wrap items-center gap-x-10 gap-y-3 rounded-xl bg-[#102e53] px-5 py-4 text-white" key={row.currency}>
        <div className="mr-auto"><p className="text-sm font-semibold text-[#ffda91]">{row.currency}</p><p className="text-xs text-slate-200">{row.count} {row.count === 1 ? "record" : "records"}</p></div>
        {(journal || invoices) && <>
          <Total title={journal ? "Debit" : "Invoiced"} value={formatBillingAmount(row.currency, row.debit)} />
          <Total title={journal ? "Credit" : "Paid"} value={formatBillingAmount(row.currency, row.credit)} />
        </>}
        {journal ? <Total title="Difference" value={formatBillingAmount(row.currency, BigInt(row.debit) - BigInt(row.credit))} /> :
          <Total title={invoices ? "Outstanding" : "Posted " + view} value={formatBillingAmount(row.currency, row.amount)} />}
      </section>)}
    </div>}
    {!result.items.length ? <Card className="p-5 text-center">
      <EmptyState title={page ? "No records on this page" : "No matching records"} description="Check the date range and currency above." />
      {page > 0 && <Link className="text-sm text-primary hover:underline" href={basePath}>First page</Link>}
    </Card> : <Card className="divide-y divide-border overflow-hidden">
      <div className="hidden grid-cols-[1fr_1.6fr_1fr_1fr] gap-4 bg-muted/60 px-5 py-3 text-xs font-medium text-muted-foreground lg:grid">
        <span>{invoices ? "Invoice / issue date" : "Journal / date"}</span><span>{invoices ? "School" : "Description / category"}</span><span>Status</span>
        <span className="text-right">{journal ? "Debit / credit" : invoices ? "Outstanding" : "Amount"}</span>
      </div>
      {result.items.map((row) => {
        const accounts = options?.accounts.filter((account) => account.currency === row.currency) ?? [];
        return <article key={row.id} className="grid min-w-0 items-center gap-3 px-5 py-4 text-sm sm:grid-cols-2 lg:grid-cols-[1fr_1.6fr_1fr_1fr] lg:gap-4">
          <div>
            {invoices ? <Link className="font-medium text-primary hover:underline" href={"/admin/billing/invoices?record=" + row.id}>{row.reference}</Link> :
              <p className="break-words font-medium">{row.reference}</p>}
            <p className="text-xs text-muted-foreground">{formatBillingDate(row.date)}</p>
          </div>
          <div className="min-w-0 break-words"><p>{row.description}</p>
            <span className="text-xs text-muted-foreground">{row.category.replaceAll("_", " ")}</span></div>
          <div><Badge variant={["POSTED","PAID"].includes(row.status) ? "success" : "secondary"}>{row.status.replaceAll("_"," ")}</Badge>
            {row.due && <p className="mt-1 text-xs text-muted-foreground">Due {formatBillingDate(row.due)}</p>}</div>
          <div className="min-w-0 break-words font-semibold tabular-nums sm:text-right">
            {journal ? <><p>Dr {formatBillingAmount(row.currency, row.debit)}</p><p>Cr {formatBillingAmount(row.currency, row.credit)}</p></> :
              <><p>{formatBillingAmount(row.currency, row.amount)}</p>
                {invoices && <p className="text-xs font-normal text-muted-foreground">Paid {formatBillingAmount(row.currency, row.credit)}</p>}</>}
          </div>
          {row.expenseId && options && <details className="col-span-full rounded-lg border border-border p-3">
            <summary className="cursor-pointer font-medium text-primary">Record payment</summary>
            {accounts.length ? <CompanyExpensePaymentForm expenseId={row.expenseId} accounts={accounts} /> :
              <p className="pt-2">An active {row.currency} account is required.</p>}
          </details>}
        </article>;
      })}
    </Card>}
    {result.total > result.pageSize && <PlatformBillingPagination basePath={basePath} page={page} pageSize={result.pageSize} total={result.total} />}
  </PageContainer>;
}

function Total({ title, value }: { title: string; value: string }) {
  return <div className="min-w-0 break-words"><p className="text-xs text-slate-200">{title}</p><p className="text-lg font-semibold tabular-nums">{value}</p></div>;
}
