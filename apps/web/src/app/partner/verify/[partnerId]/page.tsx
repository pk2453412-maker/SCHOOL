import { PageContainer, PageHeader } from "@arclivo/ui";
import { PartnerPublicVerification } from "@/features/sales/PartnerPublicVerification";

export const dynamic = "force-dynamic";

export default async function PartnerVerificationPage({ params }: { params: Promise<{ partnerId: string }> }) {
  const { partnerId } = await params;
  return <PageContainer width="content" className="space-y-4 py-8">
    <PageHeader title="Partner ID verification" description="Verify a Sales Partner’s current account status." />
    <PartnerPublicVerification partnerId={partnerId} />
  </PageContainer>;
}
