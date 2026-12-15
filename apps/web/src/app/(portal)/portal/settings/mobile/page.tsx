import Link from "next/link";
import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { SchoolMobileSettingsPanel } from "@/features/mobile-admin/SchoolMobileSettingsPanel";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getSchoolMobileSettings } from "@/server/mobile/mobile-admin.service";
import { MobileServiceError } from "@/server/mobile/mobile-core.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function SchoolMobileSettingsPage() {
  const actor = await getVerifiedSchoolActor();
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (!actor || workspace.status !== "READY") return <AccessDeniedState />;

  let overview: Awaited<ReturnType<typeof getSchoolMobileSettings>>;
  try {
    overview = await getSchoolMobileSettings(actor);
  } catch (error) {
    if (error instanceof MobileServiceError && error.status === 403) {
      return <AccessDeniedState />;
    }
    throw error;
  }

  const canManage = workspace.context.permissions.includes("school.mobile.manage");
  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Mobile Application Settings"
        description="Configure approved school mobile accent colors, default language, offline draft policies, and push behavior."
      />
      <Link className="inline-block underline" href="/portal/settings/mobile-app">School app distribution and installation materials</Link>
      <SchoolMobileSettingsPanel initialData={overview} canManage={canManage} />
    </PageContainer>
  );
}
