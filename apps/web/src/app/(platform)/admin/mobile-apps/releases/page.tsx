import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { GlobalReleasesPanel } from "@/features/mobile-admin/Phase2AdminPanels";
import { authorizeAnyPlatformPagePermission } from "@/server/platform/platform-page-guard";

export const dynamic = "force-dynamic";

export default async function MobileAppsReleasesPage() {
  if (
    !(await authorizeAnyPlatformPagePermission([
      "platform.mobile_apps.manage_releases",
      "platform.mobile.manage_releases",
      "platform.mobile_apps.view",
      "platform.mobile.view",
    ]))
  ) {
    return <AccessDeniedState />;
  }
  const canCreate = Boolean(await authorizeAnyPlatformPagePermission(["platform.mobile_apps.manage_releases","platform.mobile.manage_releases"]));
  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="Application release manager"
        description="Manage independent Android APK and iPhone PWA validation, approvals, schedules, and active public pointers."
      />
      <GlobalReleasesPanel canCreate={canCreate} />
    </PageContainer>
  );
}
