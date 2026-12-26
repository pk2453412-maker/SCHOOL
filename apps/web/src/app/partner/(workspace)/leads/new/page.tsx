import { PageContainer, PageHeader } from "@arclivo/ui";
import { PartnerLeadEntry } from "@/features/sales/PartnerLeadEntry";
import { checkSalesPageAuthorization, renderSalesAccessDenied } from "@/server/marketing/sales-page-guard";

export default async function NewPartnerLeadPage({ searchParams }: { searchParams: Promise<{ draft?: string }> }) {
  const { draft } = await searchParams;
  const { actor } = await checkSalesPageAuthorization(["platform.sales.leads.manage","platform.sales.manage_leads"]);
  if (!actor) return renderSalesAccessDenied();
  return <PageContainer width="content" className="space-y-5">
    <PageHeader title="Add a school lead" description="Start with a school, city and phone. You can fill in the rest later." />
    <PartnerLeadEntry key={draft} review={draft} owner={actor.userId} />
  </PageContainer>;
}
