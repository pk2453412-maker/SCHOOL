import { NextResponse, type NextRequest } from "next/server";
import {
  assignPlatformRole,
  authorizePlatformPermission,
  listPlatformRoleAssignments,
  listPlatformRoleAssignmentOptions,
  listPlatformRoles,
  PlatformRoleManagementError,
} from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "../../../../server/authorization-context";

async function readJson(request: NextRequest): Promise<{ valid: true; value: unknown } | { valid: false }> {
  try {
    return { valid: true, value: await request.json() };
  } catch {
    return { valid: false };
  }
}

function respondError(error: unknown) {
  if (error instanceof PlatformRoleManagementError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  throw error;
}

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const [roles, assignments, assignmentPermission] = await Promise.all([
      listPlatformRoles(actor),
      listPlatformRoleAssignments(actor),
      authorizePlatformPermission({ actor, permission: "platform.roles.assign" }),
    ]);
    const memberships = assignmentPermission.allowed
      ? await listPlatformRoleAssignmentOptions(actor)
      : [];
    return NextResponse.json({ roles, assignments, memberships });
  } catch (error) {
    return respondError(error);
  }
}

export async function POST(request: NextRequest) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const body = await readJson(request);
  if (!body.valid) return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  try {
    return NextResponse.json({ assignment: await assignPlatformRole(actor, body.value) }, { status: 201 });
  } catch (error) {
    return respondError(error);
  }
}
