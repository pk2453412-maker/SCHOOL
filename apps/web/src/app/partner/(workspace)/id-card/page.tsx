import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesPartnerIdCardWorkspace } from "@/features/sales/SalesPartnerIdCardWorkspace";

export const dynamic = "force-dynamic";

export default function PartnerIdCardPage() {
  return <PageContainer width="content" className="space-y-5">
    <PageHeader title="Digital partner ID" description="Download your ID card or share the public status verification page." />
    <SalesPartnerIdCardWorkspace />
  </PageContainer>;
}
