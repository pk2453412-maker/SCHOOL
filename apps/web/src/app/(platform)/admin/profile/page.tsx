import { AdminPersonalForm } from "@/features/platform/company-settings-forms";
import { getCompanyAccountSettings } from "@/server/platform/company-settings.service";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getEffectivePlatformPermissions } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformAccountDetails } from "@/server/platform/platform-reporting.service";

export const dynamic = "force-dynamic";

export default async function PlatformProfilePage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) {
    return (
      <PageContainer>
        <AccessDeniedState />
      </PageContainer>
    );
  }

  const [account, grants, personal] = await Promise.all([
    getPlatformAccountDetails(actor),
    getEffectivePlatformPermissions(actor),
    getCompanyAccountSettings(actor),
  ]);
  const permissionKeys = Array.from(new Set(grants.map((g) => g.permissionKey))).sort();

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="My Profile"
        description="Authenticated platform account identity, role assignment, and active permissions."
      />

      <AdminPersonalForm initial={personal.profile} displayName={account.user.displayName} phone={account.user.phone} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Account identity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {personal.profile?.photoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={personal.profile.photoUrl} alt="Profile photo" width={64} height={64} referrerPolicy="no-referrer" className="size-16 rounded-full object-cover" />
            )}
            <div>
              <p className="text-xs font-medium text-muted-foreground">Display name</p>
              <p className="mt-0.5 font-medium">{account.user.displayName}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Email address</p>
              <p className="mt-0.5">{account.user.email ?? "Not configured"}</p>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Badge variant="success">Account: {account.user.status}</Badge>
              <Badge variant="outline">Membership: {account.status}</Badge>
              {actor.twoFactorVerifiedAt ? (
                <Badge variant="secondary">2FA verified</Badge>
              ) : null}
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Last login</p>
              <p className="mt-0.5 text-muted-foreground">
                {account.user.lastLoginAt
                  ? new Intl.DateTimeFormat(personal.preferences?.language === "hi" ? "hi-IN" : "en-IN", { dateStyle: personal.preferences?.dateFormat ?? "medium", timeStyle: "short", timeZone: personal.preferences?.timezone ?? "UTC" }).format(
                      new Date(account.user.lastLoginAt),
                    )
                  : "Current session"}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Assigned platform roles</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {account.roleAssignments.length === 0 ? (
              <p className="text-muted-foreground">No active platform roles assigned.</p>
            ) : (
              <ul className="space-y-2">
                {account.roleAssignments.map((assignment) => (
                  <li
                    key={assignment.id}
                    className="flex items-center justify-between rounded-md border border-border px-3 py-2"
                  >
                    <div>
                      <p className="font-medium">{assignment.role.key === "SUPER_ADMIN" ? "Admin" : "Sales Partner"}</p>
                    </div>
                    <Badge variant="secondary">Active</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Authorized permissions ({permissionKeys.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {permissionKeys.length === 0 ? (
            <p className="text-sm text-muted-foreground">No active permissions resolved.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {permissionKeys.map((key) => (
                <Badge key={key} variant="outline" className="font-mono text-xs">
                  {key}
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
