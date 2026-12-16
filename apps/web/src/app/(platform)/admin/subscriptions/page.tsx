import { AccessDeniedState, Badge, Card, CardContent, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformSubscriptionDirectory, PlatformBillingError } from "@/server/platform/platform-billing.service";
import { PlatformBillingPagination } from "@/features/platform/PlatformBillingPagination";
import { formatBillingAmount, formatBillingDate, parseBillingPage } from "@/features/platform/billing-format";

export const dynamic = "force-dynamic";

export default async function PlatformSubscriptionsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const page = parseBillingPage((await searchParams).page);
  const pageSize = 50;
  let result;
  try { result = await getPlatformSubscriptionDirectory(actor, { page, pageSize }); }
  catch (error) {
    if (error instanceof PlatformBillingError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }

  return (
    <PageContainer className="space-y-5">
      <PageHeader title="Subscriptions" description="School plans, billing terms, renewal dates, and lifecycle state." />
      {result.items.length === 0 ? <EmptyState title="No subscriptions" description="No school subscription has been created yet." /> : (
        <div className="space-y-3">
          {result.items.map((subscription) => (
            <Card key={subscription.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="min-w-56 space-y-1">
                  <p className="font-medium">{subscription.school.name} · {subscription.school.schoolCode}</p>
                  <p className="text-sm text-muted-foreground">
                    {subscription.planVersion.plan.code} v{subscription.planVersion.version} · {subscription.billingCycle.replaceAll("_", " ")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Period ends {formatBillingDate(subscription.currentPeriodEnd)}
                    {subscription.renewalAt ? ` · Renews ${formatBillingDate(subscription.renewalAt)}` : ""}
                    {subscription.cancelAtPeriodEnd ? " · Cancels at period end" : ""}
                  </p>
                </div>
                <p className="font-semibold tabular-nums">{formatBillingAmount(subscription.currency, subscription.agreedPriceMinor)}</p>
                <Badge variant={subscription.status === "ACTIVE" ? "success" : "secondary"}>{subscription.status.replaceAll("_", " ")}</Badge>
              </CardContent>
            </Card>
          ))}
          <PlatformBillingPagination basePath="/admin/subscriptions" page={page} pageSize={pageSize} total={result.total} />
        </div>
      )}
    </PageContainer>
  );
}
