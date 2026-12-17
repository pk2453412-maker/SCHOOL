import "server-only";

import { AccessDeniedState, PageContainer } from "@arclivo/ui";
import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export async function checkSalesPageAuthorization(allowedPermissions: readonly string[]) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) {
    return { allowed: false as const, actor: null };
  }

  for (const permission of allowedPermissions) {
    const decision = await authorizePlatformPermission({ actor, permission });
    if (decision.allowed && decision.scope === "PLATFORM") {
      return { allowed: true as const, actor };
    }
  }

  return { allowed: false as const, actor };
}

export function renderSalesAccessDenied() {
  return (
    <PageContainer>
      <AccessDeniedState />
    </PageContainer>
  );
}
