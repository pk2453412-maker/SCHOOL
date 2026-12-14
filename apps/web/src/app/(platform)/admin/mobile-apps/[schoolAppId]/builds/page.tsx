import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { SchoolAppSubNav } from "@/features/mobile-admin/SchoolAppSubNav";
import { BuildQueueTable } from "@/features/mobile-admin/BuildOperationsPanels";

export const dynamic = "force-dynamic";

export default async function SchoolAppBuildsPage({
  params,
}: {
  params: Promise<{ schoolAppId: string }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const { schoolAppId } = await params;
  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="Application builds & logs"
        description="Track Android APK build stages, cancel active jobs, retry failed builds, and download signed artifacts."
      />
      <SchoolAppSubNav schoolAppId={schoolAppId} />
      <BuildQueueTable schoolAppId={schoolAppId} />
      <BuildQueueTable schoolAppId={schoolAppId} mode="logs" />
    </PageContainer>
  );
}
