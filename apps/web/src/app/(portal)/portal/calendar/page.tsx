import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { SchoolCalendar } from "@/features/calendar/SchoolCalendar";
import { isTeacherOnlyActor } from "@/features/teacher-portal/teacher-portal-config";
import { TeacherCalendarView } from "@/features/teacher-portal/views/TeacherCalendarView";
import { getSchoolCalendarFeed, SchoolErpError } from "@/server/school/school-erp.service";
import { getTeacherCalendarOverview } from "@/server/workspace/teacher-portal.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function SchoolCalendarPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;

  if (isTeacherOnlyActor(workspace.context.roleKeys)) {
    const teacherCalendar = await getTeacherCalendarOverview();
    const contextKey = [
      workspace.context.schoolId,
      workspace.context.branchScopeMode,
      workspace.context.branchId ?? "",
      workspace.context.academicSessionId ?? "",
      workspace.user.id,
    ].join(":");
    return <TeacherCalendarView key={contextKey} initialData={teacherCalendar} />;
  }

  const render = await (async () => {
    try {
      const feed = await getSchoolCalendarFeed({ workspace });
      return function renderView() { return (
        <PageContainer className="space-y-5 py-5">
          <PageHeader
            title="School calendar"
            description="Authorized school events and academic calendar milestones filtered by branch scope."
          />
          <SchoolCalendar
            initialMonthIso={feed.monthIso}
            initialNow={Date.now()}
            initialItems={feed.items}
            plannedSources={feed.plannedSources}
            authorizedBranches={workspace.authorizedBranches.map((b) => ({ id: b.id, name: b.name }))}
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
