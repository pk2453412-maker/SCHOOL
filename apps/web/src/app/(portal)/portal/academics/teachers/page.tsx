import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import {
  ClassTeacherSelector,
  TeacherAssignmentTable,
  TeacherWorkloadChart,
} from "@/features/academics";
import {
  getTeacherWorkloadSummary,
  listTeacherAssignments,
} from "@/server/academics/academics-faculty-calendar.service";
import { listClassSections } from "@/server/academics/academics-structure.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function AcademicTeachersPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("academics.view")) return <AccessDeniedState />;

  const [assignments, sections, workloads] = await Promise.all([
    listTeacherAssignments().catch(() => []),
    listClassSections().catch(() => []),
    getTeacherWorkloadSummary().catch(() => []),
  ]);

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Faculty Assignments & Teaching Workload"
        description="Effective-dated subject allocations, non-RBAC class teacher designations, and scheduled teaching period loads."
      />
      <TeacherWorkloadChart workloads={workloads} />
      <ClassTeacherSelector
        sections={sections.map((s) => ({
          id: s.id,
          className: s.class_name,
          sectionName: s.name,
          primaryTeacherName: s.class_teacher_name,
        }))}
      />
      <TeacherAssignmentTable
        rows={assignments.map((a) => ({
          id: a.id,
          teacherName: a.teacher_name,
          className: a.class_name,
          sectionName: a.section_name,
          subjectName: `${a.subject_name} (${a.subject_code})`,
          requiredWeeklyPeriods: a.required_weekly_periods,
          assignmentRole: a.assignment_role,
        }))}
      />
    </PageContainer>
  );
}
