import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { ClassProfile } from "@/features/academics";
import { getClassProfileDetail } from "@/server/academics/academics-structure.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function ClassProfilePage(context: { params: Promise<{ classId: string }> }) {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("classes.view")) return <AccessDeniedState />;

  const { classId } = await context.params;
  const detail = await getClassProfileDetail(classId);

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title={detail.classDetail.name}
        description="Class overview, sections, faculty allocations, and academic schedule context."
      />
      <ClassProfile
        classDetail={{
          id: detail.classDetail.id,
          code: detail.classDetail.code,
          name: detail.classDetail.name,
          branchName: detail.classDetail.branch_name,
          sessionName: detail.classDetail.session_name,
          maxCapacity: detail.classDetail.max_capacity,
        }}
        sections={detail.sections.map((s) => ({
          id: s.id,
          code: s.code,
          name: s.name,
          maxCapacity: s.max_capacity,
          classTeacherName: s.class_teacher_name,
          homeroomCode: s.homeroom_code,
        }))}
        teacherAssignments={detail.teacherAssignments.map((a) => ({
          id: a.id,
          teacherName: a.teacher_name,
          subjectCode: a.subject_code,
          subjectName: a.subject_name,
          requiredWeeklyPeriods: a.required_weekly_periods,
        }))}
      />
    </PageContainer>
  );
}
