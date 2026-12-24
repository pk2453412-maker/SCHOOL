import { randomUUID } from "node:crypto";
import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { ControlField, SchoolControlForm } from "@/features/platform/school-control-form";
import { formatBillingAmount } from "@/features/platform/billing-format";
import { CompanyFinanceError, listCompanyBudgets } from "@/server/platform/company-finance.service";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

export default async function CompanyBudgetsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  try {
    const result = await listCompanyBudgets(actor);
    return <PageContainer className="space-y-5"><PageHeader title="Company budget management" description="Budgets use company expense ledger entries only; forecasts never change actual records." />
      <Card><CardHeader><CardTitle>Create category budget</CardTitle></CardHeader><CardContent>
        <SchoolControlForm endpoint="/api/platform/finance/company-budgets" label="Save budget" payload={{ currency: "INR", idempotencyKey: randomUUID() }} reset fields={<>
          <ControlField name="categoryId" label="Budget category" required options={result.categories.map((category) => [category.id, category.name] as const)} />
          <ControlField name="budgetDate" label="Financial period date" type="date" required />
          <ControlField name="amountMinor" label="Budget in paise (₹1 = 100 paise)" type="text" required />
        </>} />
        <p className="mt-3 text-xs text-muted-foreground">A financial period is opened on first posting using the calendar year when no configured period overlaps the date.</p>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Budget utilization</CardTitle></CardHeader><CardContent>
        {result.budgets.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="sticky top-0 bg-card"><tr className="border-b"><th className="py-2 pr-3">Period</th><th className="py-2 pr-3">Category</th><th className="py-2 pr-3">Status</th><th className="py-2 text-right">Budget</th><th className="py-2 text-right">Recorded spend</th><th className="py-2 text-right">Remaining</th></tr></thead><tbody>{result.budgets.map((budget) => { const remaining = BigInt(budget.amountMinor) - BigInt(budget.spentMinor); return <tr key={budget.id} className="border-b last:border-0"><td className="py-2 pr-3">{budget.periodName}<span className="block text-xs text-muted-foreground">{budget.periodStart.toISOString().slice(0, 10)} – {budget.periodEnd.toISOString().slice(0, 10)}</span></td><td className="py-2 pr-3">{budget.category}</td><td className="py-2 pr-3">{budget.status}</td><td className="py-2 text-right tabular-nums">{formatBillingAmount(budget.currency, budget.amountMinor)}</td><td className="py-2 text-right tabular-nums">{formatBillingAmount(budget.currency, budget.spentMinor)}</td><td className={`py-2 text-right tabular-nums ${remaining < 0n ? "text-destructive" : "text-emerald-700"}`}>{formatBillingAmount(budget.currency, remaining.toString())}</td></tr>; })}</tbody></table></div> : <p className="text-sm text-muted-foreground">No company budgets have been set.</p>}
      </CardContent></Card>
    </PageContainer>;
  } catch (error) { if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />; throw error; }
}
