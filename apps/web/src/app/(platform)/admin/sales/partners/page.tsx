import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesPartnerDirectoryWorkspace } from "@/features/sales/SalesPartnerDirectoryWorkspace";
import { checkSalesPageAuthorization, renderSalesAccessDenied } from "@/server/marketing/sales-page-guard";

export const dynamic = "force-dynamic";

export default async function SalesPartnerDirectoryPage() {
  const access = await checkSalesPageAuthorization(["platform.sales.leads.assign"]);
  if (!access.allowed) return renderSalesAccessDenied();
  const [roles, leads] = await Promise.all([
    checkSalesPageAuthorization(["platform.roles.view"]),
    checkSalesPageAuthorization(["platform.sales.leads.view", "platform.sales.view_leads"]),
  ]);
  return <PageContainer className="space-y-6">
    <PageHeader title="Sales Partners" description="Review assigned partner accounts, workspace access and attributed schools." />
    <SalesPartnerDirectoryWorkspace canViewLeads={leads.allowed} canManageRoles={roles.allowed} />
  </PageContainer>;
}
