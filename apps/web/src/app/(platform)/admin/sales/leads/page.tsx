import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesLeadsWorkspace } from "@/features/sales/SalesLeadsWorkspace";
import {
  checkSalesPageAuthorization,
  renderSalesAccessDenied,
} from "@/server/marketing/sales-page-guard";

export const dynamic = "force-dynamic";

export default async function AdminSalesLeadsPage({ searchParams }: { searchParams: Promise<{ create?: string }> }) {
  const access = await checkSalesPageAuthorization([
    "platform.sales.leads.view",
    "platform.sales.view_leads",
  ]);
  if (!access.allowed) return renderSalesAccessDenied();

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Leads"
        description="Manage school inquiries and qualified opportunities scoped to your assignment."
      />
      <SalesLeadsWorkspace initialCreate={(await searchParams).create === "1"} />
    </PageContainer>
  );
}
