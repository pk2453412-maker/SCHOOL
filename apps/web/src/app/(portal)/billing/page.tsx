import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getSchoolBillingOverview, SchoolBillingError } from "@/server/school/school-billing.service";

export const dynamic = "force-dynamic";

export default async function SchoolBillingPage() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <AccessDeniedState />;
  let overview;
  try {
    overview = await getSchoolBillingOverview(actor);
  } catch (error) {
    if (error instanceof SchoolBillingError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }

  return (
    <PageContainer className="space-y-5">
      <PageHeader title="Billing" description="Subscription, invoice, and usage information for this school." />
      <Card>
        <CardHeader><CardTitle>Subscription</CardTitle></CardHeader>
        <CardContent>
          {overview.subscription ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium">{overview.subscription.currency} {overview.subscription.agreedPriceMinor}</p>
                <p className="text-sm text-muted-foreground">{overview.subscription.billingCycle}</p>
              </div>
              <Badge variant={overview.subscription.status === "ACTIVE" ? "success" : "secondary"}>{overview.subscription.status}</Badge>
            </div>
          ) : (
            <EmptyState title="No active subscription" description="A platform administrator must create and activate an authorized subscription." />
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Invoices</CardTitle></CardHeader>
        <CardContent>
          {overview.invoices.length === 0 ? (
            <EmptyState title="No invoices" description="Issued invoices and payment history will appear here." />
          ) : (
            <div className="space-y-3">
              {overview.invoices.map((invoice) => (
                <div key={invoice.id} className="flex items-center justify-between gap-3 border-b border-border pb-3 last:border-0">
                  <div>
                    <p className="font-medium">{invoice.invoiceNumber}</p>
                    <p className="text-sm text-muted-foreground">{invoice.currency} {invoice.totalMinor}</p>
                  </div>
                  <Badge variant={invoice.status === "PAID" ? "success" : "secondary"}>{invoice.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Usage</CardTitle></CardHeader>
        <CardContent>
          {overview.usageCounters.length === 0 ? (
            <EmptyState title="Usage unavailable" description="No usage counters have been measured for this school." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {overview.usageCounters.map((counter) => (
                <div key={counter.id} className="rounded-md border border-border p-3">
                  <p className="text-sm font-medium">{counter.resourceKey}</p>
                  <p className="text-sm text-muted-foreground">Used: {counter.usedValue} · Reserved: {counter.reservedValue}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
