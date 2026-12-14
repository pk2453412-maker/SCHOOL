import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { SingleReleaseDetailPanel } from "@/features/mobile-admin/Phase2AdminPanels";

export const dynamic = "force-dynamic";

export default async function MobileAppReleaseDetailPage({
  params,
}: {
  params: Promise<{ releaseId: string }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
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
