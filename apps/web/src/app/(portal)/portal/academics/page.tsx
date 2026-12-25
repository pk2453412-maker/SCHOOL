import Link from "next/link";
import { AccessDeniedState, Button, PageContainer, PageHeader } from "@arclivo/ui";
import { AcademicDashboard } from "@/features/academics";
import {
  listAcademicClasses,
  listClassSections,
  listFacilityAndTimingConfig,
  listSubjectsAndGroups,
} from "@/server/academics/academics-structure.service";
import { listTimetables } from "@/server/academics/academics-timetable.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function AcademicsOverviewPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("academics.view")) return <AccessDeniedState />;

  const [classes, sections, subjectsRes, facilityRes, timetables] = await Promise.all([
    listAcademicClasses().catch(() => []),
    listClassSections().catch(() => []),
    listSubjectsAndGroups().catch(() => ({ subjects: [], subjectGroups: [] })),
    listFacilityAndTimingConfig().catch(() => ({ classrooms: [], shifts: [], workingDays: [], periodTemplates: [] })),
    listTimetables().catch(() => []),
  ]);

  const currentSession = workspace.availableSessions.find((s) => s.id === workspace.context.academicSessionId);

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Academic Operations & Timetable Control Center"
        description="Manage grade structures, classes, sections, subjects, faculty workloads, and conflict-free school timetables."
      />
      <AcademicDashboard
        metrics={{
          activeClasses: classes.length,
          activeSections: sections.length,
          subjectsCount: subjectsRes.subjects.length,
          classroomsCount: facilityRes.classrooms.length,
          publishedTimetables: timetables.filter((t) => t.lifecycle_status === "PUBLISHED").length,
          draftHardConflicts: timetables.reduce(
            (sum, t) => sum + Number((t as { draft_hard_conflict_count?: number }).draft_hard_conflict_count ?? 0),
            0,
          ),
        }}
        sessionName={currentSession?.name ?? "All Sessions"}
        sessionLocked={Boolean(currentSession?.isLocked)}
        branchLabel={workspace.context.branchId ? "Selected Campus" : "All Authorized Campuses"}
      />
      <div className="flex flex-wrap gap-2">
        <Link href="/portal/classes"><Button variant="outline" size="sm">Classes Directory</Button></Link>
        <Link href="/portal/sections"><Button variant="outline" size="sm">Sections & Student Allocation</Button></Link>
        <Link href="/portal/subjects"><Button variant="outline" size="sm">Subjects & Elective Groups</Button></Link>
        <Link href="/portal/academics/curriculum"><Button variant="outline" size="sm">Curriculum</Button></Link>
        <Link href="/portal/academics/teachers"><Button variant="outline" size="sm">Teachers & Workload</Button></Link>
        <Link href="/portal/academics/classrooms"><Button variant="outline" size="sm">Classrooms & Bell Timings</Button></Link>
        <Link href="/portal/academics/calendar"><Button variant="outline" size="sm">Academic Calendar</Button></Link>
        <Link href="/portal/academics/timetables/daily"><Button variant="outline" size="sm">Daily Overrides & Substitutes</Button></Link>
        <Link href="/portal/academics/reports"><Button variant="outline" size="sm">Reports & Exports</Button></Link>
      </div>
    </PageContainer>
  );
}
