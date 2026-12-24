import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesPartnerSupportAdminWorkspace } from "@/features/sales/SalesPartnerSupportAdminWorkspace";
import { checkSalesPageAuthorization, renderSalesAccessDenied } from "@/server/marketing/sales-page-guard";

export const dynamic = "force-dynamic";

export default async function SalesPartnerSupportAdminPage() {
  const access = await checkSalesPageAuthorization(["platform.sales.leads.assign"]);
  if (!access.allowed) return renderSalesAccessDenied();
  return <PageContainer className="space-y-5">
    <PageHeader title="Partner support" description="Review support requests and reply to Sales Partners." />
    <SalesPartnerSupportAdminWorkspace />
  </PageContainer>;
}
