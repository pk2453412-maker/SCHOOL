import { cookies } from "next/headers";
import { listUserActiveSessions, SESSION_COOKIE_NAME } from "@arclivo/auth";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer } from "@arclivo/ui";
import { SecuritySessionsClient } from "@/features/school-dashboard/SchoolSettingsClients";
import { TwoFactorSettingsPanel } from "@/features/self-service/TwoFactorSettingsPanel";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";
import { getTwoFactorStatus } from "@arclivo/auth";
import { PortalLocalizedHeader } from "@/features/self-service/PortalLocaleProvider";

export const dynamic = "force-dynamic";

export default async function SchoolSettingsSecurityPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  const rawToken = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const sessions = rawToken ? await listUserActiveSessions(rawToken) : [];
  const actor = await getVerifiedSchoolActor();
  const twoFactor = actor ? await getTwoFactorStatus(actor.userId) : { enabled: false };

  return (
    <PageContainer className="space-y-5 py-5">
      <PortalLocalizedHeader title="Account security & active sessions" description="Inspect two-factor verification posture and revoke active sessions across devices." />
      <Card>
        <CardHeader><CardTitle className="text-base">Two-factor authentication status</CardTitle></CardHeader>
        <CardContent className="flex items-center justify-between text-sm">
          <div>
            <p className="font-medium text-foreground">{workspace.user.email}</p>
            <p className="text-xs text-muted-foreground">
              {workspace.user.requiresTwoFactor
                ? "Two-factor verification is required for your assigned school role."
                : "Two-factor verification is recommended for administrative accounts."}
            </p>
          </div>
          <Badge variant={workspace.user.twoFactorVerified ? "default" : "secondary"}>
            {workspace.user.twoFactorVerified ? "Verified this session" : "Not verified"}
          </Badge>
        </CardContent>
      </Card>
      <TwoFactorSettingsPanel initialEnabled={twoFactor.enabled} />

      <div className="space-y-2">
        <h2 className="text-sm font-semibold">Active authenticated sessions ({sessions.length})</h2>
        <SecuritySessionsClient initialSessions={sessions} />
      </div>
    </PageContainer>
  );
}
