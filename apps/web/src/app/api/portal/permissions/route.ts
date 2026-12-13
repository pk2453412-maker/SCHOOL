import { NextResponse } from "next/server";
import { permissionRegistry } from "@arclivo/permissions";
import { authorizeSchoolPermission } from "@arclivo/permissions/server";
import { getVerifiedSchoolActor } from "../../../../server/authorization-context";

export async function GET() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const decision = await authorizeSchoolPermission({ actor, permission: "permissions.view" });
  if (!decision.allowed || decision.scope !== "SCHOOL") {
    return NextResponse.json({ error: "You are not authorized to view school-wide permissions." }, { status: 403 });
  }
  return NextResponse.json({
    permissions: permissionRegistry
      .filter(({ contexts }) => contexts.includes("SCHOOL"))
      .map(({ key, displayName, description, module, action, allowedScopes, risk, delegable, featureKey, status }) => ({
        key,
        displayName,
        description,
        module,
        action,
        allowedScopes,
        risk,
        delegable,
        featureKey: featureKey ?? null,
        status,
      })),
  });
}
