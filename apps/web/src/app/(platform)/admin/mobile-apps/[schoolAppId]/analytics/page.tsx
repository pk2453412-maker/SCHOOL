import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { SchoolAppSubNav } from "@/features/mobile-admin/SchoolAppSubNav";
import { SchoolScopedAnalyticsPanel } from "@/features/mobile-admin/Phase2AdminPanels";

export const dynamic = "force-dynamic";

export default async function SchoolAppAnalyticsPage({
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
        title="Distribution & installation analytics"
        description="Observed download requests, HTTP transfer streams, standalone launches, and first authenticated activations."
      />
      <SchoolAppSubNav schoolAppId={schoolAppId} />
      <SchoolScopedAnalyticsPanel />
    </PageContainer>
  );
}
