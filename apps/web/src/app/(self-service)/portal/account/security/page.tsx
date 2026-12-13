import { cookies } from "next/headers";
import { listUserActiveSessions, SESSION_COOKIE_NAME } from "@arclivo/auth";
import {
  AccessDeniedState,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  PageContainer,
} from "@arclivo/ui";
import { SecuritySessionsClient } from "@/features/school-dashboard/SchoolSettingsClients";
import { TwoFactorSettingsPanel } from "@/features/self-service/TwoFactorSettingsPanel";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";
import { getTwoFactorStatus } from "@arclivo/auth";
import { PortalLocalizedHeader } from "@/features/self-service/PortalLocaleProvider";

export const dynamic = "force-dynamic";

export default async function SelfServiceAccountSecurityPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  const rawToken = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const sessions = rawToken ? await listUserActiveSessions(rawToken) : [];
  const actor = await getVerifiedSchoolActor();
  const twoFactor = actor ? await getTwoFactorStatus(actor.userId) : { enabled: false };

  return (
    <PageContainer className="space-y-5 py-5">
      <PortalLocalizedHeader title="Account security & active sessions" description="Review two-factor status and revoke signed-in sessions on other devices." />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Two-factor authentication status</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-3 text-sm">
          <div>
            <p className="text-foreground font-medium">{workspace.user.email}</p>
            <p className="text-muted-foreground text-xs">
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
      <section className="space-y-2" aria-labelledby="active-sessions-heading">
        <h2 id="active-sessions-heading" className="text-sm font-semibold">
          Active authenticated sessions ({sessions.length})
        </h2>
        <SecuritySessionsClient initialSessions={sessions} />
      </section>
    </PageContainer>
  );
}
