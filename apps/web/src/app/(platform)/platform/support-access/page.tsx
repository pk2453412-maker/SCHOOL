import { AccessDeniedState, PageContainer } from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "../../../../server/authorization-context";
import { SupportAccessPanel } from "./support-access-panel";

export default async function SupportAccessPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;
  const [requestDecision, approvalDecision, revokeDecision] = await Promise.all([
    authorizePlatformPermission({ actor, permission: "platform.support.grant_access" }),
    authorizePlatformPermission({ actor, permission: "platform.support.approve_access" }),
    authorizePlatformPermission({ actor, permission: "platform.support.revoke_access" }),
  ]);
  if (
    !requestDecision.allowed &&
    !approvalDecision.allowed &&
    !revokeDecision.allowed
  ) {
    return <PageContainer><AccessDeniedState /></PageContainer>;
  }

  return (
      <PageContainer className="space-y-6">
        <header className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">Scoped support access</h1>
          <p className="max-w-3xl text-sm text-muted-foreground">
            Requests are independently approved, limited to low-risk read access, recorded in audit history, and expire within two hours.
          </p>
        </header>
        <SupportAccessPanel
          canRequest={requestDecision.allowed && requestDecision.scope === "PLATFORM"}
          canApprove={approvalDecision.allowed && approvalDecision.scope === "PLATFORM"}
          canRevoke={revokeDecision.allowed && revokeDecision.scope === "PLATFORM"}
        />
      </PageContainer>
  );
}
