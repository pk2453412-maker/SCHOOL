import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { CreateReleaseWorkflowPanel } from "@/features/mobile-admin/Phase2AdminPanels";
import { authorizeAnyPlatformPagePermission } from "@/server/platform/platform-page-guard";

export const dynamic = "force-dynamic";

export default async function NewMobileAppReleasePage() {
  if (
    !(await authorizeAnyPlatformPagePermission([
      "platform.mobile_apps.manage_releases",
      "platform.mobile.manage_releases",
    ]))
  ) {
    return <AccessDeniedState />;
  }
  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="Create application release"
        description="Bind a completed Android APK artifact or verified iPhone PWA manifest into an immutable release candidate."
      />
      <CreateReleaseWorkflowPanel />
    </PageContainer>
  );
}
