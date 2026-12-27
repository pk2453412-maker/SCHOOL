import { z } from "zod";
import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesLeadsWorkspace } from "@/features/sales/SalesLeadsWorkspace";
import {
  checkSalesPageAuthorization,
  renderSalesAccessDenied,
} from "@/server/marketing/sales-page-guard";

export const dynamic = "force-dynamic";

export default async function AdminSalesLeadsPage({ searchParams }: { searchParams: Promise<{ create?: string; assignedToUserId?: string }> }) {
  const access = await checkSalesPageAuthorization([
    "platform.sales.leads.view",
    "platform.sales.view_leads",
  ]);
  if (!access.allowed) return renderSalesAccessDenied();

  const query = await searchParams;
  const assignee = query.assignedToUserId === "unassigned" ? "unassigned" : z.uuid().safeParse(query.assignedToUserId).data;
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Leads"
        description="Manage school inquiries and qualified opportunities scoped to your assignment."
      />
      <SalesLeadsWorkspace initialAssignee={assignee} initialCreate={query.create === "1"} />
    </PageContainer>
  );
}
