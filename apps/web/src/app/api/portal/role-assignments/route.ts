import { NextResponse, type NextRequest } from "next/server";
import {
  assignSchoolRole,
  listRoleAssignmentOptions,
  listSchoolRoleAssignments,
  RoleManagementError,
} from "@arclivo/permissions/server";
import { getVerifiedSchoolActor } from "../../../../server/authorization-context";

export async function GET() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const [assignments, options] = await Promise.all([
      listSchoolRoleAssignments(actor),
      listRoleAssignmentOptions(actor),
    ]);
    return NextResponse.json({ assignments, options });
  } catch (error) {
    if (error instanceof RoleManagementError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}

export async function POST(request: NextRequest) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }
  try {
    const assignment = await assignSchoolRole(actor, body);
    return NextResponse.json({ assignment }, { status: 201 });
  } catch (error) {
    if (error instanceof RoleManagementError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
