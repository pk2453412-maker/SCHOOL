import { NextResponse, type NextRequest } from "next/server";
import {
  authorizeSchoolPermission,
  listPermissionOverrides,
  listPermissionOverrideMemberOptions,
  requestPermissionOverride,
  RoleManagementError,
} from "@arclivo/permissions/server";
import { getVerifiedSchoolActor } from "../../../../server/authorization-context";

async function readJson(request: NextRequest): Promise<{ valid: true; value: unknown } | { valid: false }> {
  try {
    return { valid: true, value: await request.json() };
  } catch {
    return { valid: false };
  }
}

function respondError(error: unknown) {
  if (error instanceof RoleManagementError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  throw error;
}

export async function GET() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const [overrides, manageDecision, usersDecision] = await Promise.all([
      listPermissionOverrides(actor),
      authorizeSchoolPermission({ actor, permission: "roles.manage_permissions" }),
      authorizeSchoolPermission({ actor, permission: "users.view" }),
    ]);
    const options = manageDecision.allowed &&
      manageDecision.scope === "SCHOOL" &&
      usersDecision.allowed &&
      usersDecision.scope === "SCHOOL"
      ? await listPermissionOverrideMemberOptions(actor)
      : { memberships: [], branches: [] };
    return NextResponse.json({ overrides, ...options });
  } catch (error) {
    return respondError(error);
  }
}

export async function POST(request: NextRequest) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const body = await readJson(request);
  if (!body.valid) return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  try {
    return NextResponse.json({ override: await requestPermissionOverride(actor, body.value) }, { status: 201 });
  } catch (error) {
    return respondError(error);
  }
}
