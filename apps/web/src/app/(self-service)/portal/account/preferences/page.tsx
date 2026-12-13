import {
  AccessDeniedState,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  PageContainer,
  PageHeader,
  ThemeToggle,
} from "@arclivo/ui";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function SelfServiceAccountPreferencesPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Account & workspace preferences"
        description="Review your active school context and display preferences."
      />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Display & appearance</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-between text-sm">
          <div>
            <p className="text-foreground font-medium">Portal color theme</p>
            <p className="text-muted-foreground text-xs">
              Choose light or dark appearance for this browser.
            </p>
          </div>
          <ThemeToggle />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Current resolved context</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2 text-xs">
          <Badge variant="secondary">School: {workspace.branding.schoolName}</Badge>
          <Badge variant="outline">
            Branch:{" "}
            {workspace.currentBranch?.name ??
              `All authorized (${workspace.authorizedBranches.length})`}
          </Badge>
          <Badge variant="outline">
            Academic session: {workspace.currentSession?.code ?? "None"}
          </Badge>
          <Badge variant="outline">Timezone: {workspace.context.timezone}</Badge>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
