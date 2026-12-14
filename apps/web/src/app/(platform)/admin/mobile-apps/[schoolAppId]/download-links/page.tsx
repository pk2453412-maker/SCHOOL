import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { SchoolAppSubNav } from "@/features/mobile-admin/SchoolAppSubNav";
import { SchoolDownloadLinksPanel } from "@/features/mobile-admin/Phase2AdminPanels";

export const dynamic = "force-dynamic";

export default async function SchoolAppDownloadLinksPage({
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
        title="School website download links"
        description="Canonical public download, Android APK, iPhone Safari installation, and PWA entry URLs."
      />
      <SchoolAppSubNav schoolAppId={schoolAppId} />
      <SchoolDownloadLinksPanel applicationId={schoolAppId} />
    </PageContainer>
  );
}
