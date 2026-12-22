import { redirect } from "next/navigation";
import { AccessDeniedState } from "@arclivo/ui";
import { SchoolDashboardWorkspace } from "@/features/school-dashboard/SchoolDashboardWorkspace";
import { isLibrarianOnlyActor } from "@/features/librarian-portal/librarian-portal-config";
import { isTeacherOnlyActor } from "@/features/teacher-portal/teacher-portal-config";
import { isParentOnlyActor } from "@/features/parent-portal/parent-portal-config";
import { isStudentOnlyActor } from "@/features/student-portal/student-portal-config";
import {
  DashboardServiceError,
  getAuthorizedDashboardPayload,
} from "@/server/dashboard/dashboard.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function SchoolPortalDashboardPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;

  if (
    isStudentOnlyActor(workspace.context.roleKeys, workspace.user.membershipType)
  ) {
    redirect("/portal/student");
  }

  if (
    isParentOnlyActor(workspace.context.roleKeys, workspace.user.membershipType)
  ) {
    redirect("/portal/parent");
  }

  if (isLibrarianOnlyActor(workspace.context.roleKeys)) {
    redirect("/portal/library");
  }

  if (isTeacherOnlyActor(workspace.context.roleKeys)) {
    redirect("/portal/teacher");
  }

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
