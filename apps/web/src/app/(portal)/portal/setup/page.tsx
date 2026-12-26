import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { SchoolSetupView } from "@/features/school-dashboard/SchoolSetupView";
import { getSchoolSetupChecklistData, SchoolErpError } from "@/server/school/school-erp.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function SchoolSetupPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;

  const render = await (async () => {
    try {
      const setup = await getSchoolSetupChecklistData({ workspace });
      return function renderView() { return (
        <PageContainer className="space-y-5 py-5">
          <PageHeader
            title="School setup & onboarding progress"
            description="Track required school foundation milestones alongside academic setup, invitations, imports, and mobile/PWA readiness."
          />
          <SchoolSetupView {...setup} />
        </PageContainer>
      ); };
    } catch (error) {
      if (error instanceof SchoolErpError && error.status === 403) return function renderView() { return <AccessDeniedState />; };
      throw error;
    }
  })();
  return render();
}
