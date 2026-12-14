import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { SchoolAppSubNav } from "@/features/mobile-admin/SchoolAppSubNav";
import { AppBrandingEditor } from "@/features/mobile-admin/WhiteLabelWorkspacePanels";

export const dynamic = "force-dynamic";

export default async function SchoolAppBrandingPage({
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
        title="Application branding"
        description="Configure school palette, accessibility contrast, logos, icons, and splash assets."
      />
      <SchoolAppSubNav schoolAppId={schoolAppId} />
      <AppBrandingEditor applicationId={schoolAppId} />
    </PageContainer>
  );
}
