import { AccessDeniedState } from "@arclivo/ui";
import { TEACHER_ROLE_KEYS } from "@/features/teacher-portal/teacher-portal-config";
import { TeacherClassesView } from "@/features/teacher-portal/views/TeacherClassesView";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function TeacherClassDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sectionId?: string | string[] }>;
}) {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.roleKeys.some((r) => TEACHER_ROLE_KEYS.has(r.toUpperCase()))) {
    return <AccessDeniedState />;
  }
  const { id } = await params;
  const sp = await searchParams;
  const sectionId = Array.isArray(sp.sectionId) ? sp.sectionId[0] : sp.sectionId;
  const decodedId = decodeURIComponent(id);
  const contextKey = [
    workspace.context.schoolId,
    workspace.context.branchScopeMode,
    workspace.context.branchId ?? "",
    workspace.context.academicSessionId ?? "",
    workspace.user.id,
    decodedId,
    sectionId ?? "",
  ].join(":");
  return (
    <TeacherClassesView
      key={contextKey}
      classId={decodedId}
      sectionId={sectionId ?? null}
    />
  );
}
