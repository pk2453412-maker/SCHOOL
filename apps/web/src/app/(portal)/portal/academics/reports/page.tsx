import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getAcademicFutureModuleContracts, runAcademicReport } from "@/server/academics/academics-faculty-calendar.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function AcademicReportsPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("academics.reports")) return <AccessDeniedState />;

  const [report, contracts] = await Promise.all([
    runAcademicReport("class_strength", "json"),
    Promise.resolve(getAcademicFutureModuleContracts()),
  ]);

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Academic Analytics, Reports & Integration Contracts"
        description="Live PostgreSQL structural reporting, formula-safe CSV/Excel exports, and documented Phase 20–23 integration contracts."
      />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Class & Section Capacity Summary ({("rowCount" in report ? report.rowCount : 0)} sections)</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3 text-sm">
          <a href="/api/v1/school/academics/reports?report=class_strength&format=csv" className="underline">Download CSV</a>
          <a href="/api/v1/school/academics/reports?report=class_strength&format=xlsx" className="underline">Download Excel (.xlsx)</a>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Documented Future ERP Phase Integration Contracts</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {contracts.map((c) => (
            <div key={c.module} className="rounded-md border p-3">
              <div className="flex items-center justify-between font-medium">
                <span>{c.module} ({c.targetPhase})</span>
                <Badge variant="outline">{c.status}</Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{c.notes}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
