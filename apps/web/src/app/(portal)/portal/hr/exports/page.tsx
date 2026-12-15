import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function HrExportsPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("employees.export")) return <AccessDeniedState />;

  const canComp = workspace.context.permissions.includes("hr.compensation.view");

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader title="Authorized HR exports" description="Spreadsheet formula-injection safe exports strictly excluding bank account numbers and private files." />
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Download Staff Roster</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-3 text-xs">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/api/v1/school/employees/export?format=CSV" download className="rounded-md bg-indigo-600 px-3 py-2 font-medium text-white hover:bg-indigo-700">
            Download CSV
          </a>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/api/v1/school/employees/export?format=XLSX" download className="rounded-md border border-border px-3 py-2 font-medium hover:bg-muted">
            Download Excel (.xlsx)
          </a>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/api/v1/school/employees/export?format=PDF" download className="rounded-md border border-border px-3 py-2 font-medium hover:bg-muted">
            Download Print PDF
          </a>
          {canComp ? (
            <>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a href="/api/v1/school/employees/export?format=CSV&includeCompensation=1" download className="rounded-md border border-border px-3 py-2 font-medium hover:bg-muted">
                CSV with Configured Gross
              </a>
            </>
          ) : null}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
