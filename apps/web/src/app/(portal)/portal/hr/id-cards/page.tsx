import { AccessDeniedState, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { EmployeeIDCardPreview } from "@/features/hrms";
import { listEmployeesDirectory } from "@/server/hrms/hrms-employee.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function HrIdCardsPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("hr.id_cards.generate")) return <AccessDeniedState />;

  const dir = await listEmployeesDirectory({ page: 0, pageSize: 5 });
  const emp = (dir.items as Array<{ id: string; display_name: string; employee_code: string; designation_name: string | null; branch_name: string | null }>)[0];

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader title="Employee identity cards" description="Generate print-ready portrait/landscape employee ID PDFs with revocable minimum-disclosure QR verification." />
      {emp ? (
        <EmployeeIDCardPreview
          employeeId={emp.id}
          employeeName={emp.display_name}
          employeeCode={emp.employee_code}
          designationName={emp.designation_name}
          branchName={emp.branch_name}
          schoolName={workspace.branding.schoolName}
        />
      ) : (
        <InlineAlert message="Register employees before issuing ID cards." />
      )}
    </PageContainer>
  );
}
