import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { CreateSchoolAppWizard } from "@/features/mobile-admin/CreateSchoolAppWizard";

export const dynamic = "force-dynamic";

export default async function NewMobileAppPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="Create school application"
        description="Configure a verified school, application identity, branding, features, and preview."
      />
      <CreateSchoolAppWizard />
    </PageContainer>
  );
}
