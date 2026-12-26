import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { MarketingCmsConsole } from "@/features/marketing/content-management/MarketingCmsConsole";
import { authorizeAnyPlatformPagePermission } from "@/server/platform/platform-page-guard";

export const dynamic = "force-dynamic";

export default async function AdminMarketingContentPage() {
  if (
    !(await authorizeAnyPlatformPagePermission([
      "platform.marketing.content.edit",
      "platform.marketing.content.create",
      "platform.marketing.content.review",
      "platform.marketing.content.publish",
    ]))
  ) {
    return <AccessDeniedState />;
  }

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
