import Link from "next/link";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function SchoolSettingsPermissionsPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;

  const perms = new Set(workspace.context.permissions);
  if (!perms.has("permissions.view") && !perms.has("roles.view")) {
    return <AccessDeniedState />;
  }

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Effective permission matrix"
        description="Permissions resolved server-side for your active role assignments, explicit denies, and branch scope."
      />
      <div className="flex flex-wrap gap-2 text-xs">
        <Link href="/portal/settings/roles" className="rounded-md border border-border px-3 py-1.5 font-medium hover:bg-muted">
          Manage roles & assignments →
        </Link>
        <Link href="/settings/access/overrides" className="rounded-md border border-border px-3 py-1.5 font-medium hover:bg-muted">
          Scoped permission overrides →
        </Link>
        <Link href="/settings/access/reviews" className="rounded-md border border-border px-3 py-1.5 font-medium hover:bg-muted">
          Access reviews →
        </Link>
      </div>
      <Card>
        <CardHeader><CardTitle className="text-base">Granted permission keys ({workspace.context.permissions.length})</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-1.5">
          {workspace.context.permissions.sort().map((key) => (
            <Badge key={key} variant="secondary" className="font-mono text-[11px]">
              {key}
            </Badge>
          ))}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
