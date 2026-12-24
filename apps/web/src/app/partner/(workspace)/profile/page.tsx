import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesPartnerProfileWorkspace } from "@/features/sales/SalesPartnerProfileWorkspace";

export const dynamic = "force-dynamic";

export default function PartnerProfilePage() {
  return <PageContainer width="content" className="space-y-5">
    <PageHeader title="My profile" description="Your partner identity and authorized territory details." />
    <SalesPartnerProfileWorkspace />
  </PageContainer>;
}
