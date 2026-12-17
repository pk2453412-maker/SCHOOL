import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesProspectDetailWorkspace } from "@/features/sales/SalesProspectDetailWorkspace";
import {
  checkSalesPageAuthorization,
  renderSalesAccessDenied,
} from "@/server/marketing/sales-page-guard";

export const dynamic = "force-dynamic";

export default async function AdminSalesProspectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const access = await checkSalesPageAuthorization([
    "platform.sales.view_prospects",
    "platform.sales.manage_prospects",
  ]);
  if (!access.allowed) return renderSalesAccessDenied();

  const { id } = await params;

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Prospect Details"
        description="Qualified opportunity requirements, interactions, demo history, follow-ups, and onboarding linkage."
      />
      <SalesProspectDetailWorkspace prospectId={id} />
    </PageContainer>
  );
}
