import Link from "next/link";
import { AccessDeniedState, Button, Card, CardContent, Input, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { formatBillingAmount } from "@/features/platform/billing-format";
import { getPlatformCollectionReport, PlatformBillingError } from "@/server/platform/platform-billing.service";

export default async function BillingReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; through?: string; currency?: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const query = await searchParams;
  const today = new Date().toISOString().slice(0, 10);
  const from = query.from ?? today.slice(0, 7) + "-01", through = query.through ?? today;
  const currency = typeof query.currency === "string" ? query.currency.trim().toUpperCase() : "";
  try {
    const rows = await getPlatformCollectionReport(actor, { from, through, currency: currency || undefined });
    return <PageContainer className="space-y-4">
      <PageHeader title="Billing reports" description="Daily captured collections, completed refunds and net movement by currency." />
      <form className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">From (UTC)<Input name="from" type="date" defaultValue={from} required /></label>
        <label className="grid gap-1 text-sm">Through (UTC)<Input name="through" type="date" defaultValue={through} required /></label>
        <label className="grid gap-1 text-sm">Currency<Input name="currency" defaultValue={currency} maxLength={3} placeholder="All" /></label>
        <Button type="submit" size="sm">Apply</Button>
      </form>
      <div className="flex gap-2">{["csv","xlsx","pdf"].map((format) => <Button key={format} size="sm" variant="outline" asChild>
        <Link prefetch={false} href={"/api/platform/billing/reports/collections?" + new URLSearchParams({ from, through, currency, format })}>{format.toUpperCase()}</Link>
      </Button>)}</div>
      <Card><CardContent className="overflow-x-auto">{rows.length ? <table className="w-full min-w-[34rem] text-left text-sm">
        <thead><tr className="border-b">{["Date (UTC)", "Currency", "Collected", "Refunded", "Net"].map((name) =>
          <th key={name} className="p-2" scope="col">{name}</th>)}</tr></thead>
        <tbody className="divide-y">{rows.map((row) => <tr key={row.day + row.currency}>
          <td className="p-2">{row.day}</td><td className="p-2">{row.currency}</td>
          {[row.collected, row.refunded, row.net].map((money, index) =>
            <td key={index} className="p-2 tabular-nums">{formatBillingAmount(row.currency, money)}</td>)}
        </tr>)}</tbody>
      </table> : <p className="text-sm text-muted-foreground">No recorded activity matches this range.</p>}</CardContent></Card>
    </PageContainer>;
  } catch (error) {
    if (error instanceof PlatformBillingError && error.status === 403) return <AccessDeniedState />;
    if (error instanceof PlatformBillingError && error.status === 400) return <PageContainer className="space-y-3">
      <PageHeader title="Billing reports" /><p role="alert">{error.message}</p><Link href="/admin/billing/reports">Reset report filters</Link>
    </PageContainer>;
    throw error;
  }
}
