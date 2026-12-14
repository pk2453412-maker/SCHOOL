import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { SchoolAppSubNav } from "@/features/mobile-admin/SchoolAppSubNav";
import { SchoolReleaseHistoryPanel } from "@/features/mobile-admin/Phase2AdminPanels";

export const dynamic = "force-dynamic";

export default async function SchoolAppReleaseHistoryPage({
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
        title="Release audit history"
        description="Immutable record of validation, approval, scheduled publication, restoration, and withdrawals."
      />
      <SchoolAppSubNav schoolAppId={schoolAppId} />
      <SchoolReleaseHistoryPanel applicationId={schoolAppId} />
    </PageContainer>
  );
}
