import Link from "next/link";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformBillingAnalytics, PlatformBillingError } from "@/server/platform/platform-billing.service";
import { formatBillingAmount } from "@/features/platform/billing-format";

export const dynamic = "force-dynamic";

const billingLinks = [
  ["Plans", "/admin/billing/plans"],
  ["Subscriptions", "/admin/subscriptions"],
  ["Invoices", "/admin/billing/invoices"],
  ["Payments", "/admin/billing/payments"],
  ["Payment links", "/admin/billing/payment-links"],
  ["Refunds", "/admin/billing/refunds"],
] as const;

function amountTotals(rows: Array<{ currency: string; amountMinor: string }>) {
  const totals = new Map<string, bigint>();
  for (const row of rows) totals.set(row.currency, (totals.get(row.currency) ?? 0n) + BigInt(row.amountMinor));
  return [...totals].map(([currency, amount]) => ({ currency, amount }));
}

export default async function PlatformBillingDashboardPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  let analytics;
  try {
    analytics = await getPlatformBillingAnalytics(actor);
  } catch (error) {
    if (error instanceof PlatformBillingError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }

  const activeSubscriptions = analytics.subscriptions.find((row) => row.status === "ACTIVE")?.count ?? 0;
  const capturedPayments = analytics.payments
    .filter((row) => row.status === "CAPTURED")
    .map((row) => ({ currency: row.currency, amountMinor: row.amountMinor }));
  const outstandingInvoices = analytics.invoices
    .filter((row) => ["ISSUED", "PARTIALLY_PAID", "OVERDUE"].includes(row.status))
    .map((row) => ({
      currency: row.currency,
      amountMinor: (BigInt(row.totalMinor) > BigInt(row.paidMinor)
        ? BigInt(row.totalMinor) - BigInt(row.paidMinor)
        : 0n).toString(),
    }));
  const pendingRefundCount = analytics.refunds
    .filter((row) => ["REQUESTED", "APPROVED", "PROCESSING"].includes(row.status))
    .reduce((sum, row) => sum + row.count, 0);
  const recurringRevenue = analytics.recurringRevenue;

  return (
    <PageContainer className="space-y-5">
      <PageHeader title="Billing overview" description="Platform subscriptions, invoices, collected payments, and refunds." />

      <section aria-label="Billing summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader><CardTitle>Active subscriptions</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-semibold tabular-nums">{activeSubscriptions}</p></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Collected payments</CardTitle></CardHeader>
          <CardContent className="space-y-1">
            {amountTotals(capturedPayments).length === 0 ? <p className="text-2xl font-semibold">—</p> : amountTotals(capturedPayments).map((item) => (
              <p key={item.currency} className="text-lg font-semibold tabular-nums">{formatBillingAmount(item.currency, item.amount)}</p>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Outstanding invoices</CardTitle></CardHeader>
          <CardContent className="space-y-1">
            {amountTotals(outstandingInvoices).length === 0 ? <p className="text-2xl font-semibold">—</p> : amountTotals(outstandingInvoices).map((item) => (
              <p key={item.currency} className="text-lg font-semibold tabular-nums">{formatBillingAmount(item.currency, item.amount)}</p>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Refunds in progress</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-semibold tabular-nums">{pendingRefundCount}</p></CardContent>
        </Card>
      </section>

      <section aria-label="Recurring revenue" className="grid gap-4 sm:grid-cols-2">
        {(["mrr", "arr"] as const).map((metric) => (
          <Card key={metric}>
            <CardHeader><CardTitle>{metric.toUpperCase()}</CardTitle></CardHeader>
            <CardContent className="space-y-1">
              {recurringRevenue[metric].length === 0
                ? <p className="text-2xl font-semibold">—</p>
                : recurringRevenue[metric].map((item) => (
                    <p key={item.currency} className="text-lg font-semibold tabular-nums">
                      {formatBillingAmount(item.currency, item.amountMinor)}
                    </p>
                  ))}
              <p className="text-xs text-muted-foreground">{recurringRevenue.definition}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <section aria-label="Billing sections" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {billingLinks.map(([label, href]) => (
          <Link key={href} href={href} className="rounded-lg border border-border bg-card px-4 py-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Open {label}
          </Link>
        ))}
      </section>

      <Card>
        <CardHeader><CardTitle>Subscription states</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {analytics.subscriptions.length === 0
            ? <p className="text-sm text-muted-foreground">No subscriptions.</p>
            : analytics.subscriptions.map((row) => <Badge key={row.status} variant="secondary">{row.status.replaceAll("_", " ")}: {row.count}</Badge>)}
        </CardContent>
      </Card>

      {(["invoices", "payments", "refunds"] as const).map((kind) => (
        <Card key={kind}>
          <CardHeader><CardTitle>{kind[0].toUpperCase() + kind.slice(1)} by state</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {analytics[kind].length === 0
              ? <p className="text-sm text-muted-foreground">No {kind}.</p>
              : analytics[kind].map((row) => (
                  <Badge key={`${row.status}:${row.currency}`} variant="outline">
                    {row.status.replaceAll("_", " ")} · {row.currency} · {row.count} · {formatBillingAmount(row.currency, "totalMinor" in row ? row.totalMinor : row.amountMinor)}
                    {"paidMinor" in row && BigInt(row.paidMinor) > 0n ? ` · paid ${formatBillingAmount(row.currency, row.paidMinor)}` : ""}
                  </Badge>
                ))}
          </CardContent>
        </Card>
      ))}
    </PageContainer>
  );
}
