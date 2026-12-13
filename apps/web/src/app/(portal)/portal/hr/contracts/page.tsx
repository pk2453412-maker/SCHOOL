import Link from "next/link";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { EmploymentContractManager } from "@/features/hrms";
import { listEmployeesDirectory } from "@/server/hrms/hrms-employee.service";
import { getHrReportsAndAnalytics } from "@/server/hrms/hrms-lifecycle-comp.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function HrContractsPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("hr.contracts.manage")) return <AccessDeniedState />;

  const [reports, empDir] = await Promise.all([
    getHrReportsAndAnalytics("CONTRACTS").catch(() => ({ expiringContracts: [] })),
    listEmployeesDirectory({ page: 0, pageSize: 10 }),
  ]);
  const firstEmp = (empDir.items as Array<{ id: string; display_name: string }>)[0];

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader title="Employment contracts" description="Active agreements, probation terms, and approaching renewal reminders." />
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Approaching Expirations (60 Days)</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-xs">
          {(reports.expiringContracts as Array<{ id?: string; contract_number: string; end_date: string; display_name: string }>).map((c) => (
            <div key={c.contract_number} className="flex items-center justify-between rounded-md border border-border p-2.5">
              <span>{c.contract_number} — {c.display_name}</span>
              <Badge variant="outline">Ends {c.end_date}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
      {firstEmp ? (
        <EmploymentContractManager employeeId={firstEmp.id} contracts={[]} />
      ) : (
        <p className="text-xs text-muted-foreground">Register an employee first in <Link href="/portal/employees" className="text-indigo-600 underline">Employees</Link>.</p>
      )}
    </PageContainer>
  );
}
