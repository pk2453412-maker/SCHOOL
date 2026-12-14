import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { MarketingCmsConsole } from "@/features/marketing/content-management/MarketingCmsConsole";

export const dynamic = "force-dynamic";

export default async function AdminMarketingContentPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Marketing Content & Legal Versioning"
        description="Editorial drafting, review approval, publication lifecycle, and unpublish governance."
      />
      <MarketingCmsConsole />
    </PageContainer>
  );
}
