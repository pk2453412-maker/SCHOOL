import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { PlatformAnalyticsSection } from "@/features/analytics";
import { authorizeAnyPlatformPagePermission } from "@/server/platform/platform-page-guard";

export const dynamic = "force-dynamic";

export default async function PlatformSubscriptionsAnalyticsPage() {
  if (!(await authorizeAnyPlatformPagePermission(["platform.analytics.subscriptions.view"]))) {
    return <AccessDeniedState />;
  }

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
