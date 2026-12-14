import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { SchoolAppSubNav } from "@/features/mobile-admin/SchoolAppSubNav";
import { ApplicationVersionCard } from "@/features/mobile-admin/WhiteLabelWorkspacePanels";

export const dynamic = "force-dynamic";

export default async function SchoolAppSettingsPage({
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
        title="Application settings & versions"
        description="Manage semantic versions, immutable numeric version codes, and API endpoint configuration."
      />
      <SchoolAppSubNav schoolAppId={schoolAppId} />
      <ApplicationVersionCard applicationId={schoolAppId} />
    </PageContainer>
  );
}
