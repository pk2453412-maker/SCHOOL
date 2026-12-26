import { z } from "zod";
import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { MobileAppsDashboard } from "@/features/mobile-admin/MobileAppsDashboard";
import { authorizeAnyPlatformPagePermission } from "@/server/platform/platform-page-guard";

export const dynamic = "force-dynamic";

export default async function MobileAppsPage({ searchParams }: { searchParams: Promise<{ schoolId?: string }> }) {
  const authorized = await authorizeAnyPlatformPagePermission([
    "platform.mobile_apps.view",
    "platform.mobile.view",
  ]);
  if (!authorized) return <AccessDeniedState />;
  const { actor } = authorized;
  const createDecision = await authorizePlatformPermission({
    actor,
    permission: "platform.mobile_apps.create",
  });

  const filter = z.uuid().safeParse((await searchParams).schoolId);
  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="White-label school applications"
        description="Create and manage independent Android application identities and installable iPhone PWAs."
      />
      <MobileAppsDashboard key={filter.success ? filter.data : "all"} schoolId={filter.success ? filter.data : undefined} canCreate={createDecision.allowed && createDecision.scope === "PLATFORM"} />
    </PageContainer>
  );
}
