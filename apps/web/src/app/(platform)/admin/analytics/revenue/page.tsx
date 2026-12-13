import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { PlatformAnalyticsSection } from "@/features/analytics";

export const dynamic = "force-dynamic";

export default async function PlatformRevenueAnalyticsPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Platform SaaS Revenue (Strictly Isolated)"
        description="Authorized platform billing receipts without any school student fee contamination."
      />
      <PlatformAnalyticsSection view="REVENUE" />
    </PageContainer>
  );
}
