import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesDashboardWorkspace } from "@/features/sales/SalesDashboardWorkspace";
import {
  checkSalesPageAuthorization,
  renderSalesAccessDenied,
} from "@/server/marketing/sales-page-guard";

export const dynamic = "force-dynamic";

export default async function AdminSalesDashboardPage() {
  const access = await checkSalesPageAuthorization([
    "platform.sales.leads.view",
    "platform.sales.view_leads",
  ]);
  if (!access.allowed) return renderSalesAccessDenied();

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Sales dashboard"
        description="Track school enquiries from first contact through demos, proposals and onboarding."
      />
      <SalesDashboardWorkspace />
    </PageContainer>
  );
}
