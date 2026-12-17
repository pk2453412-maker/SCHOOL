import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesProspectsWorkspace } from "@/features/sales/SalesProspectsWorkspace";
import {
  checkSalesPageAuthorization,
  renderSalesAccessDenied,
} from "@/server/marketing/sales-page-guard";

export const dynamic = "force-dynamic";

export default async function AdminSalesProspectsPage() {
  const access = await checkSalesPageAuthorization([
    "platform.sales.view_prospects",
    "platform.sales.manage_prospects",
  ]);
  if (!access.allowed) return renderSalesAccessDenied();

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Prospects"
        description="Track qualified school opportunities across pipeline stages using table or board views."
      />
      <SalesProspectsWorkspace />
    </PageContainer>
  );
}
