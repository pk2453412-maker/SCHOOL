import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { SalaryStructureEditor } from "@/features/hrms";
import { listSalaryStructures } from "@/server/hrms/hrms-lifecycle-comp.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function HrSalaryStructuresPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("hr.compensation.view")) return <AccessDeniedState />;

  const data = await listSalaryStructures();
  const items = data.items as Array<{ id: string; code: string; name: string; payment_frequency: string; currency: string; is_active: boolean }>;

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader title="Salary structures" description="Reusable earnings and deduction templates stored in integer minor units. Monthly payroll runs begin in Phase 21." />
      {workspace.context.permissions.includes("hr.compensation.manage") ? <SalaryStructureEditor /> : null}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Configured Templates ({items.length})</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-xs">
          {items.map((s) => (
            <div key={s.id} className="flex items-center justify-between rounded-md border border-border p-3">
              <div>
                <p className="font-semibold">{s.name}</p>
                <p className="text-muted-foreground">{s.code} · {s.payment_frequency} · {s.currency}</p>
              </div>
              <Badge variant="outline">{s.is_active ? "Active" : "Inactive"}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
