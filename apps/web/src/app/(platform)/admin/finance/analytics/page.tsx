import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { formatBillingAmount } from "@/features/platform/billing-format";
import { ControlField, SchoolControlForm } from "@/features/platform/school-control-form";
import { CompanyFinanceError, getCompanyBreakEvenInputs, listCompanyRevenueForecasts } from "@/server/platform/company-finance.service";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

export default async function CompanySaasAnalyticsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  try {
    const [forecasts, breakEven] = await Promise.all([
      listCompanyRevenueForecasts(actor), getCompanyBreakEvenInputs(actor, "INR"),
    ]);
    return <PageContainer className="space-y-5">
      <PageHeader title="Company planning and analytics" description="Compare ledger-derived run-rate projections with explicit planning scenarios. Forecasts never post to actual company books." />
      <Card><CardHeader><CardTitle>Break-even planning</CardTitle></CardHeader><CardContent className="space-y-2 text-sm">
        <p>Average monthly posted company expenses: <strong>{formatBillingAmount(breakEven.currency, breakEven.averageMonthlyFixedCostsMinor)}</strong></p>
        <p className="text-muted-foreground">This is an expense run-rate estimate. Revenue required changes with your contribution-margin assumption and does not claim a final profit or statutory result.</p>
        <BreakEvenCalculator fixedCostsMinor={breakEven.averageMonthlyFixedCostsMinor} currency={breakEven.currency} />
      </CardContent></Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Project from posted run-rate</CardTitle></CardHeader><CardContent>
          <SchoolControlForm endpoint="/api/platform/finance/company-revenue-forecasts" label="Save run-rate forecast" reset
            payload={{ method: "RUN_RATE", currency: "INR" }} fields={<>
              <ControlField name="periodStart" label="Projection starts" type="date" required />
              <ControlField name="periodEnd" label="Projection ends" type="date" required />
            </>} />
          <p className="mt-3 text-xs text-muted-foreground">Uses posted company income and expense journals from the trailing 90 days. Subscription collections and partner wallet movements are excluded unless represented in company journals.</p>
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Save a manual scenario</CardTitle></CardHeader><CardContent>
          <SchoolControlForm endpoint="/api/platform/finance/company-revenue-forecasts" label="Save scenario" reset
            payload={{ method: "MANUAL_SCENARIO", currency: "INR" }} fields={<>
              <ControlField name="periodStart" label="Scenario starts" type="date" required />
              <ControlField name="periodEnd" label="Scenario ends" type="date" required />
              <ControlField name="revenueMinor" label="Projected revenue in paise" required />
              <ControlField name="expenseMinor" label="Projected expenses in paise" required />
            </>} />
          <p className="mt-3 text-xs text-muted-foreground">Scenario values remain separate from recorded income, expenses, forecasts and posted journals.</p>
        </CardContent></Card>
      </div>
      <Card><CardHeader><CardTitle>Saved forecast register</CardTitle></CardHeader><CardContent>
        {forecasts.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr className="border-b"><th className="py-2 pr-3">Period</th><th className="py-2 pr-3">Method</th><th className="py-2 pr-3">Revenue</th><th className="py-2 pr-3">Expenses</th><th className="py-2">Projected result</th></tr></thead><tbody>
          {forecasts.map((forecast) => <tr key={forecast.id} className="border-b last:border-0"><td className="py-2 pr-3">{forecast.periodStart} – {forecast.periodEnd}</td><td className="py-2 pr-3">{forecast.method === "RUN_RATE" ? "Posted journal run-rate" : "Manual scenario"}</td><td className="py-2 pr-3">{formatBillingAmount(forecast.currency, forecast.revenueMinor)}</td><td className="py-2 pr-3">{formatBillingAmount(forecast.currency, forecast.expenseMinor)}</td><td className="py-2">{formatBillingAmount(forecast.currency, (BigInt(forecast.revenueMinor) - BigInt(forecast.expenseMinor)).toString())}</td></tr>)}
        </tbody></table></div> : <p className="text-sm text-muted-foreground">No forecasts have been saved.</p>}
      </CardContent></Card>
    </PageContainer>;
  } catch (error) { if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />; throw error; }
}

function BreakEvenCalculator({ fixedCostsMinor, currency }: { fixedCostsMinor: string; currency: string }) {
  return <BreakEvenInputs fixedCostsMinor={fixedCostsMinor} currency={currency} />;
}

function BreakEvenInputs({ fixedCostsMinor, currency }: { fixedCostsMinor: string; currency: string }) {
  return <BreakEvenMarginPicker fixedCostsMinor={fixedCostsMinor} currency={currency} />;
}

function BreakEvenMarginPicker({ fixedCostsMinor, currency }: { fixedCostsMinor: string; currency: string }) {
  return <div className="rounded-md border border-border p-3">
    <p className="font-medium">Contribution margin scenarios</p>
    <div className="mt-2 grid gap-2 sm:grid-cols-3">{[25, 50, 75].map((margin) => {
      const numerator = BigInt(fixedCostsMinor) * 100n;
      const denominator = BigInt(margin);
      const revenueMinor = ((numerator + denominator - 1n) / denominator).toString();
      return <div key={margin} className="rounded bg-muted/50 p-3"><p>{margin}% contribution margin</p><p className="mt-1 font-semibold tabular-nums">{formatBillingAmount(currency, revenueMinor)}</p><p className="text-xs text-muted-foreground">monthly break-even revenue estimate</p></div>;
    })}</div>
  </div>;
}
