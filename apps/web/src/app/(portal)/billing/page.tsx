import { SchoolStorageOrder } from "@/features/platform/school-storage-order";
import { formatBillingAmount } from "@/features/platform/billing-format";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getSchoolBillingOverview, SchoolBillingError } from "@/server/school/school-billing.service";
import { SchoolInvoiceCheckout } from "@/features/platform/school-invoice-checkout";
import { SchoolStorageCard } from "@/features/dashboard-widgets/SchoolStorageCard";
import { authorizeSchoolPermission } from "@arclivo/permissions/server";

export const dynamic = "force-dynamic";

export default async function SchoolBillingPage() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <AccessDeniedState />;
  const canPay = await authorizeSchoolPermission({ actor, permission: "school.billing.pay" });
  let overview;
  try {
    overview = await getSchoolBillingOverview(actor);
  } catch (error) {
    if (error instanceof SchoolBillingError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }

  const otherCounters = overview.usageCounters.filter(counter => counter.resourceKey !== "storageBytes");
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
      <SchoolStorageCard storage={overview.storage} />
      {canPay.allowed && overview.subscription && overview.storageOffers?.length > 0 &&
        <SchoolStorageOrder offers={overview.storageOffers} subscriptionId={overview.subscription.id} />}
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
                    {invoice.issueDate && <a className="text-sm text-primary hover:underline"
                      href={"/api/v1/school/billing/invoices/" + invoice.id + "/pdf"}>Invoice PDF</a>}
                    <p className="text-sm text-muted-foreground">{formatBillingAmount(invoice.currency, invoice.totalMinor)}</p>
                    {invoice.items.map(item => <p key={item.id} className="text-sm">{item.description} × {item.quantity}</p>)}
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={invoice.status === "PAID" ? "success" : "secondary"}>{invoice.status}</Badge>
                    {["ISSUED", "PARTIALLY_PAID", "OVERDUE"].includes(invoice.status) &&
                      BigInt(invoice.totalMinor) > BigInt(invoice.paidMinor) && canPay.allowed &&
                      <SchoolInvoiceCheckout invoiceId={invoice.id} />}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Other usage</CardTitle></CardHeader>
        <CardContent>
          {otherCounters.length === 0 ? (
            <EmptyState title="Usage unavailable" description="No usage counters have been measured for this school." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {otherCounters.map((counter) => (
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
