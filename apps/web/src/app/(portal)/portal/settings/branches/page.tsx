import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { SchoolBranchesManager } from "@/features/school-dashboard/SchoolSettingsClients";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { listSchoolBranchesAdmin, SchoolErpError } from "@/server/school/school-erp.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function SchoolSettingsBranchesPage() {
  const actor = await getVerifiedSchoolActor();
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (!actor || workspace.status !== "READY") return <AccessDeniedState />;

  const perms = new Set(workspace.context.permissions);
  const render = await (async () => {
    try {
      const branches = await listSchoolBranchesAdmin(actor);
      return function renderView() { return (
        <PageContainer className="space-y-5 py-5">
          <PageHeader
            title="Campus branches"
            description="Authorized campus branch configuration bounded by your active subscription quota."
          />
          <SchoolBranchesManager
            canCreate={perms.has("branches.create") || perms.has("branches.manage")}
            initialBranches={branches}
          />
        </PageContainer>
      ); };
    } catch (error) {
      if (error instanceof SchoolErpError && error.status === 403) return function renderView() { return <AccessDeniedState />; };
      throw error;
    }
  })();
  return render();
}
