import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformBillingAnalytics, PlatformBillingError } from "@/server/platform/platform-billing.service";

export const dynamic = "force-dynamic";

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
  return (
    <PageContainer className="space-y-5">
      <PageHeader title="Billing" description="Real database-backed billing status. MRR and ARR remain unavailable until recurring subscription snapshots exist." />
      <section className="grid gap-4 md:grid-cols-3">
        {[
          ["MRR", "UNAVAILABLE"],
          ["ARR", "UNAVAILABLE"],
          ["Subscription periods", String(analytics.subscriptions.reduce((sum, row) => sum + row.count, 0))],
        ].map(([title, value]) => (
          <Card key={title}>
            <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
            <CardContent><p className="text-2xl font-semibold">{value}</p></CardContent>
          </Card>
        ))}
      </section>
      <Card>
        <CardHeader><CardTitle>Subscription states</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {analytics.subscriptions.length === 0
            ? <p className="text-sm text-muted-foreground">No subscriptions.</p>
            : analytics.subscriptions.map((row) => <Badge key={row.status} variant="secondary">{row.status}: {row.count}</Badge>)}
        </CardContent>
      </Card>
      {(["invoices", "payments", "refunds"] as const).map((kind) => (
        <Card key={kind}>
          <CardHeader><CardTitle>{kind[0].toUpperCase() + kind.slice(1)}</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {analytics[kind].length === 0
              ? <p className="text-sm text-muted-foreground">No {kind}.</p>
              : analytics[kind].map((row) => (
                  <Badge key={`${row.status}:${row.currency}`} variant="outline">
                    {row.status} · {row.currency} · {row.count} · {("totalMinor" in row ? row.totalMinor : "amountMinor" in row ? row.amountMinor : "0")}
                  </Badge>
                ))}
          </CardContent>
        </Card>
      ))}
    </PageContainer>
  );
}
