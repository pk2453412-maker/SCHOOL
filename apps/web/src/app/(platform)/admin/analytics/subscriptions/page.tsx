import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { PlatformAnalyticsSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default async function PlatformSubscriptionsAnalyticsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="SaaS Subscription Funnel & Lifecycle"
        description="Trial conversions, active renewals, grace periods, and churn visibility."
      />
      <PlatformAnalyticsSection view="SUBSCRIPTIONS" />
    </PageContainer>
  );
}
