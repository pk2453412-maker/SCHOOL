import "server-only";
import { authorizePlatformPermission, type VerifiedPlatformActor } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export async function authorizeAnyPlatformPagePermission(
  permissions: readonly string[],
): Promise<{ actor: VerifiedPlatformActor } | null> {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return null;
  for (const permission of permissions) {
    const decision = await authorizePlatformPermission({ actor, permission });
    if (decision.allowed && decision.scope === "PLATFORM") {
      return { actor };
    }
  }
  return null;
}
