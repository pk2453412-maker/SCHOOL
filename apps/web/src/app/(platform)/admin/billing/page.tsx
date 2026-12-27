import Link from "next/link";
import { getEffectivePlatformPermissions } from "@arclivo/permissions/server";
import { ArrowUpRight, CalendarCheck, CreditCard, ReceiptText, RotateCcw } from "lucide-react";
import { billingStatusLabel } from "@/features/platform/billing-filters";
import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformBillingAnalytics, PlatformBillingError } from "@/server/platform/platform-billing.service";
import { formatBillingAmount } from "@/features/platform/billing-format";

export const dynamic = "force-dynamic";

const directories = {
  subscriptions: { label: "Subscriptions", path: "/admin/subscriptions", permission: "platform.subscriptions.view", icon: CalendarCheck },
  invoices: { label: "Invoices", path: "/admin/billing/invoices", permission: "platform.billing.invoices.view", icon: ReceiptText },
  payments: { label: "Payments", path: "/admin/billing/payments", permission: "platform.billing.payments.view", icon: CreditCard },
  refunds: { label: "Refunds", path: "/admin/billing/refunds", permission: "platform.billing.refunds.request", icon: RotateCcw },
};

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

  const grants = await getEffectivePlatformPermissions(actor);
  const permissions = new Set(grants.filter((grant) => grant.scopes.includes("PLATFORM")).map((grant) => grant.permissionKey));
  const summary = [
    { key: "subscriptions", title: "Active subscriptions", value: String(activeSubscriptions), filter: "ACTIVE" },
    { key: "invoices", title: "Outstanding balance", value: amountTotals(outstandingInvoices), filter: "outstanding" },
    { key: "payments", title: "Captured payments", value: amountTotals(capturedPayments), filter: "CAPTURED" },
    { key: "refunds", title: "Refunds in progress", value: String(pendingRefundCount), filter: "in-progress" },
  ] as const;

  return <PageContainer className="space-y-5">
    <PageHeader title="Billing overview" description="Current subscriptions and all-time billing activity. Amounts are grouped by currency." />
    <section aria-label="Billing summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {summary.map(({ key, title, value, filter }) => {
        const { icon: Icon, path, permission } = directories[key];
        const content = <>
          <div className="flex items-center justify-between gap-2 text-sm font-medium text-muted-foreground">
            <Icon size={18} className="text-primary" aria-hidden="true" />
            {permissions.has(permission) && <ArrowUpRight size={16} aria-hidden="true" />}
          </div>
          <p className="mt-4 text-sm text-muted-foreground">{title}</p>
          <div className="mt-1 break-words text-xl font-semibold tabular-nums">
            {typeof value === "string" ? value : value.length ? value.map(({ currency, amount }) =>
              <p key={currency}>{formatBillingAmount(currency, amount)}</p>) : "—"}
          </div>
        </>;
        return <Card className="min-w-0" key={key}>
          {permissions.has(permission) ?
            <Link href={path + (filter ? "?status=" + filter : "")} className="block h-full rounded-xl p-5 hover:bg-muted">{content}</Link>
            : <div className="p-5">{content}</div>}
        </Card>;
      })}
    </section>
    <section aria-label="Recurring revenue" className="grid gap-5 rounded-2xl bg-[#0d294b] p-6 text-white sm:grid-cols-2 xl:grid-cols-3">
      <div className="sm:col-span-2 xl:col-span-1">
        <h2 className="text-lg font-semibold">Recurring revenue</h2>
        <p className="mt-2 max-w-xl text-xs leading-5 text-slate-300">{recurringRevenue.definition}</p>
      </div>
      {(["mrr", "arr"] as const).map((metric) => <div key={metric} className="min-w-0 border-l border-white/20 pl-5">
        <h3 className="mb-2 text-sm font-medium text-[#ffda91]">{metric === "mrr" ? "Monthly · MRR" : "Annual · ARR"}</h3>
        <div className="break-words text-2xl font-semibold tabular-nums">
          {recurringRevenue[metric].length ? recurringRevenue[metric].map((row) =>
            <p key={row.currency}>{formatBillingAmount(row.currency, row.amountMinor)}</p>) : "—"}
        </div>
      </div>)}
    </section>
    <section aria-label="Status breakdown" className="grid gap-4 xl:grid-cols-2">
      {summary.map(({ key }) => {
        const { label, path, permission } = directories[key];
        return <Card key={key} className="min-w-0">
          <CardHeader><CardTitle>{label} by status</CardTitle></CardHeader>
          <CardContent className="divide-y divide-border text-sm">
            {!analytics[key].length && <p className="text-muted-foreground">No {key} yet.</p>}
            {analytics[key].map((row) => {
              const status = billingStatusLabel(row.status);
              const id = row.status + ("currency" in row ? row.currency : "");
              return <div key={id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-2">
                  {permissions.has(permission) ? <Link className="font-medium text-primary hover:underline" href={path + "?status=" + row.status}>{status}</Link> : status}
                  <span className="rounded-md bg-muted px-2 py-0.5 text-xs tabular-nums">{row.count}</span>
                </div>
                {"currency" in row && <div className="min-w-0 break-words text-right font-medium tabular-nums">
                  {formatBillingAmount(row.currency, "totalMinor" in row ? row.totalMinor : row.amountMinor)}
                  {"paidMinor" in row && BigInt(row.paidMinor) > 0n && <p className="text-xs text-muted-foreground">Paid {formatBillingAmount(row.currency, row.paidMinor)}</p>}
                </div>}
              </div>;
            })}
          </CardContent>
        </Card>;
      })}
    </section>
  </PageContainer>;
}
