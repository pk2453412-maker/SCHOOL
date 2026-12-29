import { hasTeacherRole } from "@arclivo/portal-core";
import { isTeacherOnlyActor } from "@/features/teacher-portal/teacher-portal-config";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export async function isTeacherLmsWorkspace(): Promise<boolean> {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return false;
  return (
    hasTeacherRole(workspace.context.roleKeys) &&
    isTeacherOnlyActor(workspace.context.roleKeys)
  );
}
