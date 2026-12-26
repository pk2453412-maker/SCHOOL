import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { SingleReleaseDetailPanel } from "@/features/mobile-admin/Phase2AdminPanels";
import { authorizeAnyPlatformPagePermission } from "@/server/platform/platform-page-guard";

export const dynamic = "force-dynamic";

export default async function MobileAppReleaseDetailPage({
  params,
}: {
  params: Promise<{ releaseId: string }>;
}) {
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
  const { releaseId } = await params;
  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="Release verification & approval"
        description="Inspect release checks, record formal approval, publish atomically, or withdraw unsafe releases."
      />
      <SingleReleaseDetailPanel releaseId={releaseId} />
    </PageContainer>
  );
}
