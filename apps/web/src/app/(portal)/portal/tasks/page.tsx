import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { SchoolTasksView } from "@/features/school-dashboard/SchoolTasksView";
import { getSchoolPendingTasks, SchoolErpError } from "@/server/school/school-erp.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function SchoolTasksPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  const render = await (async () => {
    try {
      const pending = await getSchoolPendingTasks({ workspace });
      return function renderView() { return (
        <PageContainer className="space-y-5 py-5">
          <PageHeader
            title="Pending actions & tasks"
            description="Actionable items aggregated directly from authorized admission intake, editorial approvals, support replies, and billing."
          />
          <SchoolTasksView items={pending.items} plannedWorkflows={pending.plannedWorkflows} />
        </PageContainer>
      ); };
    } catch (error) {
      if (error instanceof SchoolErpError && error.status === 403) return function renderView() { return <AccessDeniedState />; };
      throw error;
    }
  })();
  return render();
}
