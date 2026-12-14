import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { SalesPipelineConsole } from "@/features/marketing/sales-conversion/SalesPipelineConsole";

export const dynamic = "force-dynamic";

export default async function AdminSalesPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="School Sales CRM"
        description="Qualified school inquiries, demo booking requests, representative assignments, and follow-up tracking."
      />
      <SalesPipelineConsole />
    </PageContainer>
  );
}
