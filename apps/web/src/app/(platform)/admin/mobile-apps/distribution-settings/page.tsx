import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { GlobalDistributionSettingsPanel } from "@/features/mobile-admin/Phase2AdminPanels";
import { authorizeAnyPlatformPagePermission } from "@/server/platform/platform-page-guard";

export const dynamic = "force-dynamic";

export default async function MobileAppsDistributionSettingsPage() {
  if (
    !(await authorizeAnyPlatformPagePermission([
      "platform.mobile_apps.manage_distribution",
      "platform.mobile.publish",
      "platform.mobile_apps.view",
      "platform.mobile.view",
    ]))
  ) {
    return <AccessDeniedState />;
  }
  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="Distribution defaults & active policies"
        description="Review global artifact retention defaults, HTTPS verification constraints, and school distribution states."
      />
      <GlobalDistributionSettingsPanel />
    </PageContainer>
  );
}
