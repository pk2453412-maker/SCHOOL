import { readFinancePeriod, type FinanceParams } from "@/features/platform/finance-period";
import { AccessDeniedState, Button, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { formatBillingAmount } from "@/features/platform/billing-format";
import { CompanyFinanceError, getCompanySaasRevenueAnalytics } from "@/server/platform/company-finance.service";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

export default async function CompanyRevenuePage({ searchParams }: { searchParams: Promise<FinanceParams> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const filters = readFinancePeriod(await searchParams);
  if (!filters) return <PageContainer><PageHeader title="Check the report dates" description="Choose valid start and end dates in order." />
    <a href="/admin/finance/revenue" className="text-primary hover:underline">Reset dates</a></PageContainer>;
  try {
    const analytics = await getCompanySaasRevenueAnalytics(actor, filters.from, filters.through);
    return <PageContainer className="space-y-5">
      <PageHeader title="Company SaaS revenue analytics" description="Track subscription run-rate, captured collections and school-level contribution before shared company overhead." />
      <Card><CardContent className="pt-5"><form className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">From<input className="h-9 rounded-md border border-input bg-background px-3" name="from" type="date" defaultValue={analytics.range.from} required /></label>
        <label className="grid gap-1 text-sm">Through<input className="h-9 rounded-md border border-input bg-background px-3" name="through" type="date" defaultValue={analytics.range.through} required /></label>
        <Button type="submit" size="sm">Apply period</Button>
      </form></CardContent></Card>
      {analytics.totals.length ? analytics.totals.map((total) => <section key={total.currency} aria-label={`${total.currency} SaaS metrics`} className="space-y-3">
        <h2 className="text-lg font-semibold">{total.currency}</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric title="Active post-trial subscriptions" value={String(total.activeSubscriptions)} />
          <Metric title="Monthly recurring revenue" value={formatBillingAmount(total.currency, total.mrrMinor)} />
          <Metric title="Annual recurring revenue" value={formatBillingAmount(total.currency, total.arrMinor)} />
          <Metric title="Collected contribution proxy" value={formatBillingAmount(total.currency, total.collectedContributionMinor)} />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Metric title="Captured collections" value={formatBillingAmount(total.currency, total.collectionsMinor)} />
          <Metric title="Completed refunds" value={formatBillingAmount(total.currency, total.refundsMinor)} />
          <Metric title="Posted partner commission expense" value={formatBillingAmount(total.currency, total.commissionMinor)} />
        </div>
      </section>) : <Card><CardContent className="pt-5 text-sm text-muted-foreground">No active recurring subscriptions or captured platform collections are recorded for this period.</CardContent></Card>}
      <Card><CardHeader><CardTitle>School contribution detail</CardTitle></CardHeader><CardContent>
        {analytics.schools.length ? <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead><tr className="border-b border-border text-xs text-muted-foreground"><th className="py-2 pr-3">School</th><th className="py-2 pr-3">Active subscriptions</th><th className="py-2 pr-3">MRR</th><th className="py-2 pr-3">Captured</th><th className="py-2 pr-3">Refunds</th><th className="py-2 pr-3">Partner commission</th><th className="py-2">Contribution proxy</th></tr></thead><tbody>
          {analytics.schools.map((school) => <tr key={`${school.schoolId}:${school.currency}`} className="border-b border-border/60"><td className="py-2 pr-3 font-medium">{school.schoolName}<span className="ml-2 text-xs text-muted-foreground">{school.currency}</span></td><td className="py-2 pr-3">{school.activeSubscriptions}</td><td className="py-2 pr-3 tabular-nums">{formatBillingAmount(school.currency, school.mrrMinor)}</td><td className="py-2 pr-3 tabular-nums">{formatBillingAmount(school.currency, school.collectionsMinor)}</td><td className="py-2 pr-3 tabular-nums">{formatBillingAmount(school.currency, school.refundsMinor)}</td><td className="py-2 pr-3 tabular-nums">{formatBillingAmount(school.currency, school.commissionMinor)}</td><td className="py-2 tabular-nums">{formatBillingAmount(school.currency, school.collectedContributionMinor)}</td></tr>)}
        </tbody></table></div> : <p className="text-sm text-muted-foreground">No school-level SaaS records are available yet.</p>}
      </CardContent></Card>
      <p className="text-xs text-muted-foreground">{analytics.definitions.recurringRevenue} {analytics.definitions.collectedContribution} {analytics.definitions.profitability}</p>
    </PageContainer>;
  } catch (error) { if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />; throw error; }
}

function Metric({ title, value }: { title: string; value: string }) {
  return <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle></CardHeader><CardContent className="text-xl font-semibold tabular-nums">{value}</CardContent></Card>;
}
