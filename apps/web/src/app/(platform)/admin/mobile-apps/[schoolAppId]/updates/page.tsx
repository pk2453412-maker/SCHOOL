import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { SchoolAppSubNav } from "@/features/mobile-admin/SchoolAppSubNav";
import { SchoolVersionUpdatesPanel } from "@/features/mobile-admin/Phase2AdminPanels";

export const dynamic = "force-dynamic";

export default async function SchoolAppUpdatesPage({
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
        title="Application updates & compatibility policy"
        description="Configure minimum supported numeric Android version codes, update enforcement, and change scope."
      />
      <SchoolAppSubNav schoolAppId={schoolAppId} />
      <SchoolVersionUpdatesPanel applicationId={schoolAppId} />
    </PageContainer>
  );
}
