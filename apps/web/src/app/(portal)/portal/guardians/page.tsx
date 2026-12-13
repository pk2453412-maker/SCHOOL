import Link from "next/link";
import { AccessDeniedState, Badge, Card, CardContent, PageContainer, PageHeader } from "@arclivo/ui";
import { listSchoolGuardians } from "@/server/students/guardian-account.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function GuardiansDirectoryPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("guardians.view")) return <AccessDeniedState />;

  const directory = await listSchoolGuardians({ page: 0, pageSize: 50 });

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Parents & guardians directory"
        description="Independent guardian master profiles supporting multi-student households, granular child access scopes, and verified portal invitations."
      />
      <Card>
        <CardContent className="p-4 text-xs">
          {directory.items.length === 0 ? (
            <p className="text-muted-foreground">No guardian records registered yet.</p>
          ) : (
            <div className="divide-y divide-border">
              {directory.items.map((g) => (
                <div key={String(g.id)} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <Link href={`/portal/guardians/${g.id}`} className="font-medium text-foreground hover:text-primary">
                      {String(g.full_name)}
                    </Link>
                    <p className="text-muted-foreground">
                      {String(g.phone)}{g.email ? ` · ${String(g.email)}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{String(g.linked_students_count ?? 0)} student(s)</Badge>
                    <Badge variant="outline">{g.account_status ? `Login: ${String(g.account_status)}` : "No login"}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
