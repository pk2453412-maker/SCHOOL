import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesPartnerApplicationsWorkspace } from "@/features/sales/SalesPartnerApplicationsWorkspace";
import { checkSalesPageAuthorization, renderSalesAccessDenied } from "@/server/marketing/sales-page-guard";

export const dynamic = "force-dynamic";

export default async function SalesPartnerApplicationsPage() {
  const access = await checkSalesPageAuthorization(["platform.sales.leads.assign"]);
  if (!access.allowed) return renderSalesAccessDenied();
  return <PageContainer className="space-y-6">
    <PageHeader title="Sales Partner applications" description="Review applications, request missing details, and record an approval or rejection decision." />
    <SalesPartnerApplicationsWorkspace />
  </PageContainer>;
}
