import Link from "next/link";
import { AccessDeniedState, Badge, Button, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader, ThemeToggle } from "@arclivo/ui";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function SchoolSettingsPreferencesPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Account & workspace preferences"
        description="View your active workspace context, theme preference, and pinned modules."
      />

      <Card>
        <CardHeader><CardTitle className="text-base">Display & appearance</CardTitle></CardHeader>
        <CardContent className="flex items-center justify-between text-sm">
          <div>
            <p className="font-medium text-foreground">ERP portal color theme</p>
            <p className="text-xs text-muted-foreground">Switch cleanly between Light (#F8FAFC) and Dark (#09090B) workspace tokens.</p>
          </div>
          <ThemeToggle />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Current resolved context</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-xs">
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">School: {workspace.branding.schoolName}</Badge>
            <Badge variant="outline">
              Branch scope: {workspace.currentBranch ? workspace.currentBranch.name : `All authorized (${workspace.authorizedBranches.length})`}
            </Badge>
            <Badge variant="outline">
              Session: {workspace.currentSession?.code ?? "None"}
            </Badge>
            <Badge variant="outline">Timezone: {workspace.context.timezone}</Badge>
          </div>
          <div className="pt-2">
            <Link href="/portal/dashboard">
              <Button size="sm" variant="outline">Customize dashboard layout →</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
