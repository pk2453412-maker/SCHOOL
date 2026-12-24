import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesPartnerTargetsWorkspace } from "@/features/sales/SalesPartnerTargetsWorkspace";

export const dynamic = "force-dynamic";

export default function PartnerTargetsPage() {
  return <PageContainer className="space-y-5">
    <PageHeader title="Monthly targets" description="Your current lead, demo and school conversion progress." />
    <SalesPartnerTargetsWorkspace />
  </PageContainer>;
}
