import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesLeadsWorkspace } from "@/features/sales/SalesLeadsWorkspace";

export default function NewPartnerLeadPage() {
  return <PageContainer className="space-y-5">
    <PageHeader title="Add a school" description="Create a school lead assigned to your Sales Partner workspace." />
    <SalesLeadsWorkspace initialCreate partnerMode />
  </PageContainer>;
}
