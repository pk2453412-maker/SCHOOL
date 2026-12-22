import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock, Lock } from "lucide-react";
import { AccessDeniedState, Badge, Button, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { evaluateERPModuleAccess, erpModuleRegistry } from "@/features/navigation/erp-module-registry";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function SchoolErpPlannedOrRestrictedModulePage({
  params,
}: {
  params: Promise<{ module: string }>;
}) {
  const { module } = await params;
  const targetRoute = `/portal/${module}`;
  const mod = erpModuleRegistry.find((m) => m.route === targetRoute);
  if (!mod) {
    notFound();
  }

  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") {
    return <AccessDeniedState />;
  }

  const access = evaluateERPModuleAccess(mod, {
    schoolStatus: workspace.context.schoolStatus,
    permissions: new Set(workspace.context.permissions),
    enabledFeatures: new Set(workspace.context.enabledFeatures),
    roleKeys: new Set(workspace.context.roleKeys.map((role) => role.toUpperCase())),
  });

  if (access.availability === "PERMISSION_DENIED") {
    return <AccessDeniedState />;
  }

  return (
    <PageContainer className="py-8">
      <Card className="mx-auto max-w-2xl border-dashed">
        <CardHeader className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <PageHeader title={mod.label} description={mod.description} />
            <Badge variant="outline">
              {access.availability === "SUBSCRIPTION_RESTRICTED"
                ? "Subscription upgrade required"
                : "Under development"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          {access.availability === "SUBSCRIPTION_RESTRICTED" ? (
            <p className="flex items-center gap-2">
              <Lock className="size-4 shrink-0 text-amber-500" aria-hidden="true" />
              {access.reason}
            </p>
          ) : (
            <p className="flex items-center gap-2">
              <Clock className="size-4 shrink-0" aria-hidden="true" />
              {access.reason ?? "This ERP module is registered in the central navigation catalog and scheduled for a future implementation phase. No placeholder data is displayed."}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Link href="/portal/dashboard">
              <Button size="sm" variant="outline">Return to dashboard</Button>
            </Link>
            {access.availability === "SUBSCRIPTION_RESTRICTED" && (
              <Link href="/portal/billing">
                <Button size="sm">View subscription plan</Button>
              </Link>
            )}
          </div>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
