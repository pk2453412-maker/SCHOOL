import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { StudentDirectoryClient } from "@/features/students/views/StudentDirectoryClient";
import { getStudentCapacityAndAdmissionMetadata } from "@/server/students/student-admissions.service";
import { listSchoolStudents } from "@/server/students/student-core.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function SchoolStudentsDirectoryPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("students.view")) return <AccessDeniedState />;

  const [directory, meta] = await Promise.all([
    listSchoolStudents({ page: 0, pageSize: 25 }),
    getStudentCapacityAndAdmissionMetadata(),
  ]);

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Student directory"
        description="Centralized permanent student records, academic enrollments, and document status filtered to your authorized branches."
      />
      <StudentDirectoryClient
        initialItems={directory.items}
        initialTotalCount={directory.totalCount}
        branches={meta.branches}
        sessions={meta.sessions}
        capacity={meta.capacity}
        permissions={workspace.context.permissions}
      />
    </PageContainer>
  );
}
