import { schoolReturn } from "@/features/platform/school-links";
import { getSchoolOnboardingModuleOptions, readSchoolDraft } from "@/server/platform/school-onboarding.service";
import { AccessDeniedState, PageContainer } from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { SchoolProvisioningWizard } from "@/features/platform/school-provisioning-wizard";

export default async function NewPlatformSchoolPage({ searchParams }: { searchParams: Promise<{ returnTo?: string }> }) {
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
  const { returnTo } = await searchParams;
  return <SchoolProvisioningWizard back={schoolReturn(typeof returnTo === "string" ? returnTo : null)} initialDraft={draft} moduleOptions={moduleOptions} />;
}
