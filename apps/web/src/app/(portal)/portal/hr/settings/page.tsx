import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { listHrmsMetadata } from "@/server/hrms/hrms-org.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function HrSettingsPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("hr.designations.manage")) return <AccessDeniedState />;

  const meta = await listHrmsMetadata();
  const numCfg = meta.employeeNumberConfig as { prefix: string; include_year: boolean; padding: number; starting_number: number };
  const customFields = meta.customFields as Array<{ id: string; field_key: string; label: string; field_type: string; is_sensitive: boolean }>;

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader title="HR settings & numbering" description="Concurrency-safe employee code formatting, system categories, and approved custom fields." />
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Employee Code Series</CardTitle></CardHeader>
        <CardContent className="text-xs space-y-1">
          <p>Prefix: <span className="font-mono font-semibold">{numCfg.prefix}</span></p>
          <p>Include Year: {numCfg.include_year ? "Yes" : "No"} · Sequence Padding: {numCfg.padding} digits</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Custom Employee Fields ({customFields.length})</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-xs">
          {customFields.map((f) => (
            <div key={f.id} className="flex items-center justify-between rounded-md border border-border p-2.5">
              <span>{f.label} ({f.field_key}) — {f.field_type}</span>
              {f.is_sensitive ? <Badge variant="outline">Restricted</Badge> : null}
            </div>
          ))}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
