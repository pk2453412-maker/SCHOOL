import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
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
      <PageHeader title="School application" description="Configuration, Android builds, PWA manifest, preview, and version history." />
      <a className="inline-block underline" href={`/admin/mobile-apps/${schoolAppId}/distribution`}>Distribution settings and Android update policy</a>
      <SchoolApplicationDetail key={schoolAppId} applicationId={schoolAppId} />
      <ReleaseManagementTable applicationId={schoolAppId} />
    </PageContainer>
  );
}
