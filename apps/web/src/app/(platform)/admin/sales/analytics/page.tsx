import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesAnalyticsWorkspace } from "@/features/sales/SalesAnalyticsWorkspace";
import {
  checkSalesPageAuthorization,
  renderSalesAccessDenied,
} from "@/server/marketing/sales-page-guard";

export const dynamic = "force-dynamic";

export default async function AdminSalesAnalyticsPage() {
  const access = await checkSalesPageAuthorization(["platform.sales.analytics.view"]);
  if (!access.allowed) return renderSalesAccessDenied();

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Sales Analytics"
        description="Database-backed conversion funnel, demo completion, follow-up adherence, and pipeline response times."
      />
      <SalesAnalyticsWorkspace />
    </PageContainer>
  );
}
