import { notFound } from "next/navigation";
import { TeacherWorkspaceView } from "@/features/self-service/TeacherWorkspaceView";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export default async function TeacherWorkspacePage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") {
    notFound();
  }

  const teacherRoles = new Set(["TEACHER", "CLASS_TEACHER", "SUBJECT_TEACHER"]);
  if (!workspace.context.roleKeys.some((role) => teacherRoles.has(role.toUpperCase()))) {
    notFound();
  }

  return <TeacherWorkspaceView />;
}
