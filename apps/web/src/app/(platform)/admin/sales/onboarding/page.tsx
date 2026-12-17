import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesOnboardingWorkspace } from "@/features/sales/SalesOnboardingWorkspace";
import {
  checkSalesPageAuthorization,
  renderSalesAccessDenied,
} from "@/server/marketing/sales-page-guard";

export const dynamic = "force-dynamic";

export default async function AdminSalesOnboardingPage() {
  const access = await checkSalesPageAuthorization(["platform.sales.manage_onboarding"]);
  if (!access.allowed) return renderSalesAccessDenied();

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="School Onboarding"
        description="Track school implementation readiness, intake checklists, and handoff progress into operations."
      />
      <SalesOnboardingWorkspace />
    </PageContainer>
  );
}
