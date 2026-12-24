import Link from "next/link";
import { AccessDeniedState, Button, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { formatBillingAmount } from "@/features/platform/billing-format";
import { CompanyFinanceError, getCompanyFinancialCalendar } from "@/server/platform/company-finance.service";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

export default async function CompanyFinancialCalendarPage({ searchParams }: { searchParams: Promise<{ from?: string; through?: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const filters = await searchParams;
  try {
    const calendar = await getCompanyFinancialCalendar(actor, filters.from, filters.through);
    return <PageContainer className="space-y-5"><PageHeader title="Company financial calendar" description="Review configured tax due dates, vendor bills, recurring expenses and financial period end dates." />
      <Card><CardContent className="pt-5"><form className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">From<input className="h-9 rounded-md border border-input bg-background px-3" type="date" name="from" defaultValue={calendar.range.from} required /></label>
        <label className="grid gap-1 text-sm">Through<input className="h-9 rounded-md border border-input bg-background px-3" type="date" name="through" defaultValue={calendar.range.through} required /></label>
        <Button type="submit" size="sm">Apply period</Button>
      </form></CardContent></Card>
      <Card><CardHeader><CardTitle>Scheduled finance events</CardTitle></CardHeader><CardContent>
        {calendar.events.length ? <div className="divide-y divide-border">{calendar.events.map((event) => <article key={`${event.kind}:${event.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
          <div><p className="font-medium">{event.title}</p><p className="text-xs text-muted-foreground">{event.date} · {event.kind.replaceAll("_", " ")} · {event.status}</p></div>
          <div className="flex items-center gap-3">{event.amountMinor !== null && event.currency && <span className="text-sm font-semibold tabular-nums">{formatBillingAmount(event.currency, event.amountMinor)}</span>}<Link className="text-sm text-primary underline-offset-4 hover:underline" href={event.href}>Open record</Link></div>
        </article>)}</div> : <p className="text-sm text-muted-foreground">No configured finance events fall within this date range.</p>}
      </CardContent></Card>
      <p className="text-xs text-muted-foreground">The calendar shows recorded dates. It does not make tax, payroll or statutory filing decisions.</p>
    </PageContainer>;
  } catch (error) { if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />; throw error; }
}
