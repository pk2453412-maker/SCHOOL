import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesPartnerProfileWorkspace } from "@/features/sales/SalesPartnerProfileWorkspace";

export const dynamic = "force-dynamic";

export default function PartnerProfilePage() {
  return <PageContainer className="space-y-5">
    <PageHeader title="My profile" description="Manage your contact details and check your assigned territory." />
    <SalesPartnerProfileWorkspace />
  </PageContainer>;
}
