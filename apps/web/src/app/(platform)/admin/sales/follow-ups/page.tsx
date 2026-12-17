import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesFollowUpsWorkspace } from "@/features/sales/SalesFollowUpsWorkspace";
import {
  checkSalesPageAuthorization,
  renderSalesAccessDenied,
} from "@/server/marketing/sales-page-guard";

export const dynamic = "force-dynamic";

export default async function AdminSalesFollowUpsPage() {
  const access = await checkSalesPageAuthorization([
    "platform.sales.leads.view",
    "platform.sales.view_leads",
  ]);
  if (!access.allowed) return renderSalesAccessDenied();

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Follow-ups"
        description="Daily follow-up work queue organized by Overdue, Today, Upcoming, and Completed tasks."
      />
      <SalesFollowUpsWorkspace />
    </PageContainer>
  );
}
