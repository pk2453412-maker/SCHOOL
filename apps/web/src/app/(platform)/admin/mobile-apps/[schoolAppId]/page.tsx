import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { SchoolAppSubNav } from "@/features/mobile-admin/SchoolAppSubNav";
import { SchoolApplicationDetail } from "@/features/mobile-admin/SchoolApplicationDetail";
import { ReleaseManagementTable } from "@/features/mobile-app-management/ReleaseManagementTable";

export const dynamic = "force-dynamic";

export default async function SchoolApplicationDetailPage({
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
        title="School application"
        description="Configuration, Android builds, iPhone PWA manifest, preview, and version history."
      />
      <SchoolAppSubNav schoolAppId={schoolAppId} />
      <SchoolApplicationDetail key={schoolAppId} applicationId={schoolAppId} />
      <ReleaseManagementTable applicationId={schoolAppId} />
    </PageContainer>
  );
}
