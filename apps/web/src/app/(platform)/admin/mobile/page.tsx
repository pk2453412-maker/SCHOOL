import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getEffectivePlatformPermissions } from "@arclivo/permissions/server";
import { PlatformMobileConsole } from "@/features/mobile-admin/PlatformMobileConsole";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformMobileOverview } from "@/server/mobile/mobile-admin.service";
import { MobileServiceError } from "@/server/mobile/mobile-core.service";

export const dynamic = "force-dynamic";

export default async function PlatformMobilePage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;

  let overview: Awaited<ReturnType<typeof getPlatformMobileOverview>> | null = null;
  let canManage = false;

  try {
    const [loadedOverview, grants] = await Promise.all([
      getPlatformMobileOverview(actor),
      getEffectivePlatformPermissions(actor),
    ]);
    overview = loadedOverview;
    canManage = grants.some((g) => g.permissionKey === "platform.mobile.manage");
  } catch (error) {
    if (error instanceof MobileServiceError && error.status === 403) {
      return <AccessDeniedState />;
    }
    throw error;
  }

  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="Mobile Application Control Center"
        description="Manage supported Android & iOS versions, maintenance banners, push readiness, and aggregate mobile registrations."
      />
      <PlatformMobileConsole initialData={overview} canManage={canManage} />
    </PageContainer>
  );
}
