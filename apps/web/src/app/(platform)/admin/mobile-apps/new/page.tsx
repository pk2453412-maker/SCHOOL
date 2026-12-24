import { z } from "zod";
import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { CreateSchoolAppWizard } from "@/features/mobile-admin/CreateSchoolAppWizard";

export const dynamic = "force-dynamic";

export default async function NewMobileAppPage({ searchParams }: { searchParams: Promise<{ schoolId?: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const decision = await authorizePlatformPermission({
    actor,
    permission: "platform.mobile_apps.create",
  });
  if (!decision.allowed || decision.scope !== "PLATFORM") return <AccessDeniedState />;

  const initialSchoolId = z.uuid().safeParse((await searchParams).schoolId).data;
  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="Create school application"
        description="Configure a verified school, application identity, branding, features, and preview."
      />
      <CreateSchoolAppWizard initialSchoolId={initialSchoolId} />
    </PageContainer>
  );
}
