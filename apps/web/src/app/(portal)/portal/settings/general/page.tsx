import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { SchoolProfileAndBrandingForm } from "@/features/school-dashboard/SchoolSettingsClients";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getSchoolSettingsOverview } from "@/server/school/school-erp.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function SchoolSettingsGeneralPage() {
  const actor = await getVerifiedSchoolActor();
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (!actor || workspace.status !== "READY") return <AccessDeniedState />;

  const perms = new Set(workspace.context.permissions);
  if (!perms.has("settings.view") && !perms.has("school.view")) return <AccessDeniedState />;

  const overview = await getSchoolSettingsOverview(actor);
  const canEdit = perms.has("settings.update") || perms.has("school.update");

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Regional & general settings"
        description="Configure authoritative school timezone, locale language, and reporting currency."
      />
      <SchoolProfileAndBrandingForm
        mode="regional"
        canEdit={canEdit}
        initialData={{
          schoolName: overview.school?.name ?? "",
          schoolCode: overview.school?.schoolCode ?? "",
          legalName: overview.profile?.legalName ?? "",
          educationBoard: overview.profile?.educationBoard ?? "",
          affiliationNumber: overview.profile?.affiliationNumber ?? "",
          email: overview.profile?.email ?? "",
          phone: overview.profile?.phone ?? "",
          addressLine1: overview.profile?.addressLine1 ?? "",
          city: overview.profile?.city ?? "",
          stateProvince: overview.profile?.stateProvince ?? "",
          postalCode: overview.profile?.postalCode ?? "",
          logoAssetId: overview.profile?.logoAssetId ?? "",
          timezone: overview.regional.timezone,
          language: overview.regional.locale,
          currency: overview.regional.currency,
          brandingAssets: overview.brandingAssets,
        }}
      />
    </PageContainer>
  );
}
