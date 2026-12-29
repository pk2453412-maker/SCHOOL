import { AccessDeniedState } from "@arclivo/ui";
import { hasTeacherRole } from "@arclivo/portal-core";
import { TeacherHelpView } from "@/features/teacher-portal/views/TeacherHelpView";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export default async function TeacherHelpPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY" || !hasTeacherRole(workspace.context.roleKeys)) {
    return <AccessDeniedState />;
  }
  const grants = new Set(workspace.context.permissions);
  return <TeacherHelpView canViewTickets={grants.has("school.support.view_own") || grants.has("school.support.view_school")} />;
}
