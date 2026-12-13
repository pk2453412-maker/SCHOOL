import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { PeriodAttendanceGrid } from "@/features/attendance";
import { listTimetables } from "@/server/academics/academics-timetable.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function PeriodAttendancePage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("attendance.view")) return <AccessDeniedState />;

  const timetables = await listTimetables().catch(() => []);
  const periods = timetables.slice(0, 6).map((t) => ({
    timetableEntryId: t.id,
    periodLabel: `${t.name} (${t.code})`,
    subjectName: t.name,
    teachingGroupName: null,
    teacherName: "Scheduled Timetable",
    markedCount: 0,
    totalEligible: 0,
    submissionState: "NOT_MARKED",
  }));

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Period-Wise Attendance & Reconciliation"
        description="Track subject/elective period registers from published timetables without double-counting student percentages."
      />
      <PeriodAttendanceGrid periods={periods} />
    </PageContainer>
  );
}
