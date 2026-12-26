import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { PlatformAnalyticsSection } from "@/features/analytics";
import { authorizeAnyPlatformPagePermission } from "@/server/platform/platform-page-guard";

export const dynamic = "force-dynamic";

export default async function PlatformRevenueAnalyticsPage() {
  if (!(await authorizeAnyPlatformPagePermission(["platform.billing.invoices.view"]))) {
    return <AccessDeniedState />;
  }

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Platform SaaS Revenue (Strictly Isolated)"
        description="Authorized platform billing receipts without any school student fee contamination."
      />
      <PlatformAnalyticsSection view="REVENUE" />
    </PageContainer>
  );
}
