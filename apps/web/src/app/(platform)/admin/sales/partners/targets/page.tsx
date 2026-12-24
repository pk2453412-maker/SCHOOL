import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesPartnerTargetsAdminWorkspace } from "@/features/sales/SalesPartnerTargetsAdminWorkspace";
import { checkSalesPageAuthorization, renderSalesAccessDenied } from "@/server/marketing/sales-page-guard";

export const dynamic = "force-dynamic";

export default async function SalesPartnerTargetsPage() {
  const access = await checkSalesPageAuthorization(["platform.sales.leads.assign"]);
  if (!access.allowed) return renderSalesAccessDenied();
  return <PageContainer className="space-y-5">
    <PageHeader title="Partner targets" description="Set monthly lead, completed demo and school conversion goals for active Sales Partners." />
    <SalesPartnerTargetsAdminWorkspace />
  </PageContainer>;
}
