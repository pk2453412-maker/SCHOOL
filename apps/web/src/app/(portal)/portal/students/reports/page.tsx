import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { StudentReportsClient } from "@/features/students/views/StudentProfileClient";
import { getStudentCapacityAndAdmissionMetadata } from "@/server/students/student-admissions.service";
import { runStudentReportOrAnalytics } from "@/server/students/student-import-export-reports.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function StudentReportsPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("students.reports.view")) return <AccessDeniedState />;

  const [report, meta] = await Promise.all([
    runStudentReportOrAnalytics({ reportKey: "student_strength" }),
    getStudentCapacityAndAdmissionMetadata(),
  ]);

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Student operational reports"
        description="Authoritative PostgreSQL student strength, class/branch breakdowns, conversions, documents, and guardian account counts."
      />
      <StudentReportsClient initialReport={report} branches={meta.branches} />
    </PageContainer>
  );
}
