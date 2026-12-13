import { AccessDeniedState, PageContainer } from "@arclivo/ui";
import {
  authorizePlatformPermission,
} from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "../../../../server/authorization-context";
import { PlatformRoleManagementPanel } from "./platform-role-management-panel";

export default async function PlatformRolesPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;
  const decision = await authorizePlatformPermission({ actor, permission: "platform.roles.view" });
  if (!decision.allowed || decision.scope !== "PLATFORM") {
    return <PageContainer><AccessDeniedState /></PageContainer>;
  }
  const [assignmentDecision, managementDecision] = await Promise.all([
    authorizePlatformPermission({ actor, permission: "platform.roles.assign" }),
    authorizePlatformPermission({ actor, permission: "platform.roles.manage" }),
  ]);

  return (
      <PageContainer>
        <div className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Platform access</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage platform role templates and assignments. Unimplemented permissions remain inactive.
          </p>
        </div>
        <PlatformRoleManagementPanel
          canAssign={assignmentDecision.allowed && assignmentDecision.scope === "PLATFORM"}
          canManageProtectedRoles={managementDecision.allowed && managementDecision.scope === "PLATFORM"}
        />
      </PageContainer>
  );
}
