import { AccessDeniedState } from "@arclivo/ui";
import { TEACHER_ROLE_KEYS } from "@/features/teacher-portal/teacher-portal-config";
import { TeacherMeetingsView } from "@/features/teacher-portal/views/TeacherMeetingsView";
import { resolveTeacherShellContext } from "@/server/workspace/teacher-navigation.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function TeacherMeetingsPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.roleKeys.some((r) => TEACHER_ROLE_KEYS.has(r.toUpperCase()))) {
    return <AccessDeniedState />;
  }
  const teacherContext = await resolveTeacherShellContext();
  if (!teacherContext?.access.meetings) {
    return <AccessDeniedState />;
  }
  return <TeacherMeetingsView />;
}
