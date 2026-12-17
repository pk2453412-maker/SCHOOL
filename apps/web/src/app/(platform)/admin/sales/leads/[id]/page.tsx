import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesLeadDetailWorkspace } from "@/features/sales/SalesLeadDetailWorkspace";
import {
  checkSalesPageAuthorization,
  renderSalesAccessDenied,
} from "@/server/marketing/sales-page-guard";

export const dynamic = "force-dynamic";

export default async function AdminSalesLeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const access = await checkSalesPageAuthorization([
    "platform.sales.leads.view",
    "platform.sales.view_leads",
  ]);
  if (!access.allowed) return renderSalesAccessDenied();

  const { id } = await params;

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Lead Profile"
        description="Full school profile, stage workflow, notes, follow-up tasks, demo requests, and conversion handoff."
      />
      <SalesLeadDetailWorkspace leadId={id} />
    </PageContainer>
  );
}
