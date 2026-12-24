import { getSchoolOnboardingModuleOptions, readSchoolDraft } from "@/server/platform/school-onboarding.service";
import { AccessDeniedState, PageContainer } from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { SchoolProvisioningWizard } from "@/features/platform/school-provisioning-wizard";

export default async function NewPlatformSchoolPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor)
    return (
      <PageContainer>
        <AccessDeniedState />
      </PageContainer>
    );
  const decision = await authorizePlatformPermission({
    actor,
    permission: "platform.schools.create",
  });
  if (!decision.allowed || decision.scope !== "PLATFORM") {
    return (
      <PageContainer>
        <AccessDeniedState />
      </PageContainer>
    );
  }
  const [draft, moduleOptions] = await Promise.all([readSchoolDraft(actor), getSchoolOnboardingModuleOptions(actor)]);
  return <SchoolProvisioningWizard initialDraft={draft} moduleOptions={moduleOptions} />;
}
