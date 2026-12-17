import { cookies } from "next/headers";
import { getTwoFactorStatus, listUserActiveSessions, listUserActiveSessionsBySessionId, SESSION_COOKIE_NAME } from "@arclivo/auth";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader, ThemeToggle } from "@arclivo/ui";
import { PlatformAccountSettingsClient } from "@/features/platform/platform-account-settings";
import { getVerifiedPlatformActor, getVerifiedRequestSession } from "@/server/authorization-context";
import { getPlatformAccountDetails } from "@/server/platform/platform-reporting.service";

export const dynamic = "force-dynamic";

export default async function PlatformSettingsPage() {
  const [actor, verified] = await Promise.all([
    getVerifiedPlatformActor(),
    getVerifiedRequestSession(),
  ]);
  if (!actor || !verified) {
    return (
      <PageContainer>
        <AccessDeniedState />
      </PageContainer>
    );
  }

  const rawToken = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const [account, twoFactor, sessions] = await Promise.all([
    getPlatformAccountDetails(actor),
    getTwoFactorStatus(actor.userId),
    rawToken
      ? listUserActiveSessions(rawToken)
      : listUserActiveSessionsBySessionId(verified.session.sessionId),
  ]);

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Settings"
        description="Personal workspace appearance, authentication status, and active session controls."
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Appearance</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-between text-sm">
          <div>
            <p className="font-medium">Color theme</p>
            <p className="text-xs text-muted-foreground">
              Switch between light, dark, and system appearance for this browser.
            </p>
          </div>
          <ThemeToggle />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Account security</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <div>
            <p className="font-medium">{account.user.email ?? account.user.displayName}</p>
            <p className="text-xs text-muted-foreground">
              Two-factor authentication status for your personal platform login.
            </p>
          </div>
          <Badge variant={twoFactor.enabled ? "success" : "secondary"}>
            {twoFactor.enabled ? "2FA Enabled" : "2FA Not Configured"}
          </Badge>
        </CardContent>
      </Card>

      <PlatformAccountSettingsClient
        initialSessions={sessions.map((s) => ({
          id: s.id,
          deviceType: s.deviceType ?? "WEB",
          deviceName: s.deviceName,
          ipAddress: s.ipAddress,
          authenticationLevel: s.authenticationLevel,
          lastActivityAt: s.lastActivityAt,
          expiresAt: s.expiresAt,
          current: s.isCurrent,
        }))}
      />
    </PageContainer>
  );
}
