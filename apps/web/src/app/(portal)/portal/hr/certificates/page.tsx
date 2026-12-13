import { AccessDeniedState, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { EmployeeCertificatePreview } from "@/features/hrms";
import { listEmployeesDirectory } from "@/server/hrms/hrms-employee.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function HrCertificatesPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("hr.certificates.issue")) return <AccessDeniedState />;

  const dir = await listEmployeesDirectory({ page: 0, pageSize: 5 });
  const emp = (dir.items as Array<{ id: string; display_name: string; employee_code: string }>)[0];

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader title="HR certificates & official letters" description="Issue immutable snapshot PDFs across all 8 approved appointment, experience, and relieving templates." />
      {emp ? (
        <EmployeeCertificatePreview
          employeeId={emp.id}
          employeeName={emp.display_name}
          employeeCode={emp.employee_code}
          schoolName={workspace.branding.schoolName}
        />
      ) : (
        <InlineAlert message="Register employees before generating letters." />
      )}
    </PageContainer>
  );
}
