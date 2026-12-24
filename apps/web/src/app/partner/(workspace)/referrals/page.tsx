import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesPartnerReferralsWorkspace } from "@/features/sales/SalesPartnerReferralsWorkspace";

export const dynamic = "force-dynamic";

export default function PartnerReferralsPage() {
  return <PageContainer width="content" className="space-y-5">
    <PageHeader title="Referrals" description="Share your partner application link and review attributed results." />
    <SalesPartnerReferralsWorkspace />
  </PageContainer>;
}
