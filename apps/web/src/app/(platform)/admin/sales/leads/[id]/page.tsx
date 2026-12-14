import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { SalesLeadDetailClient } from "@/features/marketing/sales-conversion/SalesLeadDetailClient";

export const dynamic = "force-dynamic";

export default async function AdminSalesLeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const { id } = await params;

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="School Lead Detail"
        description="Manage lifecycle status transitions, call outcomes, assignments, and follow-up history."
      />
      <SalesLeadDetailClient leadId={id} />
    </PageContainer>
  );
}
