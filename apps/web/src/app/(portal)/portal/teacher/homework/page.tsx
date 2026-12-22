import { AccessDeniedState } from "@arclivo/ui";
import { TEACHER_ROLE_KEYS } from "@/features/teacher-portal/teacher-portal-config";
import { TeacherHomeworkView } from "@/features/teacher-portal/views/TeacherHomeworkView";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function TeacherHomeworkPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.roleKeys.some((r) => TEACHER_ROLE_KEYS.has(r.toUpperCase()))) {
    return <AccessDeniedState />;
  }
  return <TeacherHomeworkView />;
}
