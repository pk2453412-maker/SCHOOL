import { AccessDeniedState, Badge, Card, CardContent, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformSubscriptionDirectory, PlatformBillingError } from "@/server/platform/platform-billing.service";

export const dynamic = "force-dynamic";

export default async function PlatformSubscriptionsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  let result;
  try { result = await getPlatformSubscriptionDirectory(actor, { page: 0, pageSize: 50 }); }
  catch (error) {
    if (error instanceof PlatformBillingError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
  return (
    <PageContainer className="space-y-5">
      <PageHeader title="Subscriptions" description="Centralized school subscription records." />
      {result.items.length === 0 ? <EmptyState title="No subscriptions" description="No school subscription has been created." /> : (
        <div className="grid gap-3">
          {result.items.map((subscription) => (
            <Card key={subscription.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div><p className="font-medium">{subscription.school.name}</p><p className="text-sm text-muted-foreground">{subscription.currency} {subscription.agreedPriceMinor} · {subscription.billingCycle}</p></div>
                <Badge variant={subscription.status === "ACTIVE" ? "success" : "secondary"}>{subscription.status}</Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
