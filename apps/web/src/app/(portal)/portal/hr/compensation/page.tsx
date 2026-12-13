import Link from "next/link";
import { AccessDeniedState, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { CompensationHistory, MaskedBankDetails } from "@/features/hrms";
import { listEmployeesDirectory } from "@/server/hrms/hrms-employee.service";
import { getMaskedEmployeeBankDetails } from "@/server/hrms/hrms-lifecycle-comp.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function HrCompensationPage({
  searchParams,
}: {
  searchParams: Promise<{ employeeId?: string }>;
}) {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  const canViewComp = workspace.context.permissions.includes("hr.compensation.view");
  const canViewBank = workspace.context.permissions.includes("hr.bank_details.view");
  if (!canViewComp && !canViewBank) return <AccessDeniedState />;

  const sp = await searchParams;
  const dir = await listEmployeesDirectory({ page: 0, pageSize: 10 });
  const targetId = sp.employeeId ?? (dir.items as Array<{ id: string }>)[0]?.id;
  const bankRecord = targetId && canViewBank ? await getMaskedEmployeeBankDetails(targetId, false).catch(() => null) : null;

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader title="Compensation & encrypted bank records" description="Effective-dated salary revisions and masked AES-256-GCM bank accounts. Payslip generation begins in Phase 21." />
      <InlineAlert message="Configured salary structures are estimates only; payroll calculations and statutory deductions are deferred to Phase 21." />
      {canViewComp ? <CompensationHistory records={[]} /> : null}
      {targetId && canViewBank ? (
        <MaskedBankDetails
          employeeId={targetId}
          initialRecord={bankRecord}
          canManage={workspace.context.permissions.includes("hr.bank_details.manage")}
        />
      ) : null}
      {!targetId ? (
        <p className="text-xs text-muted-foreground">Select or register an employee in <Link href="/portal/employees" className="text-indigo-600 underline">Employees</Link>.</p>
      ) : null}
    </PageContainer>
  );
}
