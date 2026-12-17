import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesOnboardingDetailWorkspace } from "@/features/sales/SalesOnboardingDetailWorkspace";
import {
  checkSalesPageAuthorization,
  renderSalesAccessDenied,
} from "@/server/marketing/sales-page-guard";

export const dynamic = "force-dynamic";

export default async function AdminSalesOnboardingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const access = await checkSalesPageAuthorization(["platform.sales.manage_onboarding"]);
  if (!access.allowed) return renderSalesAccessDenied();

  const { id } = await params;

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Onboarding Record"
        description="Sales intake checklist, school requirements packet, and operational provisioning handoff status."
      />
      <SalesOnboardingDetailWorkspace onboardingId={id} />
    </PageContainer>
  );
}
