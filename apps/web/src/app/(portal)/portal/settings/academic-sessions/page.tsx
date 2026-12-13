import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { SchoolAcademicSessionsManager } from "@/features/school-dashboard/SchoolSettingsClients";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { listAcademicSessionsAdmin, SchoolErpError } from "@/server/school/school-erp.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function SchoolSettingsAcademicSessionsPage() {
  const actor = await getVerifiedSchoolActor();
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (!actor || workspace.status !== "READY") return <AccessDeniedState />;

  const perms = new Set(workspace.context.permissions);
  const render = await (async () => {
    try {
      const sessions = await listAcademicSessionsAdmin(actor);
      return function renderView() { return (
        <PageContainer className="space-y-5 py-5">
          <PageHeader
            title="Academic sessions"
            description="Manage school academic years, designate the global current session, and enforce lock policies."
          />
          <SchoolAcademicSessionsManager
            canManage={perms.has("academic_sessions.update") || perms.has("academic_sessions.manage")}
            initialSessions={sessions.map((s) => ({
              id: s.id,
              code: s.code,
              name: s.name,
              startDate: s.startDate.toISOString(),
              endDate: s.endDate.toISOString(),
              status: s.status,
              isCurrent: s.isCurrent,
              isLocked: s.isLocked,
            }))}
          />
        </PageContainer>
      ); };
    } catch (error) {
      if (error instanceof SchoolErpError && error.status === 403) return function renderView() { return <AccessDeniedState />; };
      throw error;
    }
  })();
  return render();
}
