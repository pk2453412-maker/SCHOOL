import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesPartnerSupportWorkspace } from "@/features/sales/SalesPartnerSupportWorkspace";

export const dynamic = "force-dynamic";

export default function PartnerSupportPage() {
  return <PageContainer className="space-y-5">
    <PageHeader title="Partner support" description="Create a support request, follow Admin replies, or reopen a resolved ticket." />
    <SalesPartnerSupportWorkspace />
  </PageContainer>;
}
