import { AccessDeniedState } from "@arclivo/ui";
import { TEACHER_ROLE_KEYS } from "@/features/teacher-portal/teacher-portal-config";
import { TeacherDashboardView } from "@/features/teacher-portal/views/TeacherDashboardView";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function TeacherDashboardPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.roleKeys.some((r) => TEACHER_ROLE_KEYS.has(r.toUpperCase()))) {
    return <AccessDeniedState />;
  }
  const contextKey = [
    workspace.context.schoolId,
    workspace.user.id,
    workspace.currentBranch?.id ?? "",
    workspace.currentSession?.id ?? "",
    workspace.context.roleKeys.join(","),
  ].join(":");

  return (
    <TeacherDashboardView
      key={contextKey}
      contextKey={contextKey}
      teacherName={workspace.user.fullName}
      sessionName={workspace.currentSession?.name ?? null}
      branchName={workspace.currentBranch?.name ?? null}
    />
  );
}
