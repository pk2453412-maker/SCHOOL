import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { BulkImportWizard } from "@/features/students/components/BulkImportWizard";
import { getStudentCapacityAndAdmissionMetadata } from "@/server/students/student-admissions.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function BulkImportStudentsPage({ searchParams }: { searchParams: Promise<{ school?: string }> }) {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  const { school } = await searchParams;
  if (school && school !== workspace.context.schoolId) return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("students.import")) return <AccessDeniedState />;

  const meta = await getStudentCapacityAndAdmissionMetadata();

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Bulk CSV & Excel student import"
        description="Upload validated student rosters with leading-zero preservation, duplicate detection, and atomic seat quota verification."
      />
      <BulkImportWizard branches={meta.branches} sessions={meta.sessions} />
    </PageContainer>
  );
}
