import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { EmployeeImportWizard } from "@/features/hrms";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function HrImportPage({ searchParams }: { searchParams: Promise<{ school?: string }> }) {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  const { school } = await searchParams;
  if (school && school !== workspace.context.schoolId) return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("employees.import")) return <AccessDeniedState />;

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader title="Bulk employee import" description="Upload validated CSV or Excel spreadsheets with capacity quota checks and row-level retry support." />
      <EmployeeImportWizard />
    </PageContainer>
  );
}
