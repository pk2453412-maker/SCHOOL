import { AccessDeniedState } from "@arclivo/ui";
import { SchoolDashboardWorkspace } from "@/features/school-dashboard/SchoolDashboardWorkspace";
import {
  DashboardServiceError,
  getAuthorizedDashboardPayload,
} from "@/server/dashboard/dashboard.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function SchoolPortalDashboardPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;

  const render = await (async () => {
    try {
      const dashboard = await getAuthorizedDashboardPayload({ workspace });
      return function renderView() { return <SchoolDashboardWorkspace workspace={workspace} initialDashboard={dashboard} />; };
    } catch (error) {
      if (error instanceof DashboardServiceError && error.status === 403) {
        return function renderView() { return <AccessDeniedState />; };
      }
      throw error;
    }
  })();
  return render();
}
