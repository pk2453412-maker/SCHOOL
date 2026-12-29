import { AccessDeniedState } from "@arclivo/ui";
import { TEACHER_ROLE_KEYS } from "@/features/teacher-portal/teacher-portal-config";
import { TeacherScheduleView } from "@/features/teacher-portal/views/TeacherScheduleView";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function TeacherSchedulePage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.roleKeys.some((r) => TEACHER_ROLE_KEYS.has(r.toUpperCase()))) {
    return <AccessDeniedState />;
  }
  const contextKey = [
    workspace.context.schoolId,
    workspace.context.branchScopeMode,
    workspace.context.branchId ?? "",
    workspace.context.academicSessionId ?? "",
    workspace.user.id,
  ].join(":");
  return <TeacherScheduleView key={contextKey} />;
}
