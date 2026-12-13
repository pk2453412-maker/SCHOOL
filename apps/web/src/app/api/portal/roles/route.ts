import { NextResponse, type NextRequest } from "next/server";
import { createCustomSchoolRole, listSchoolRoles, RoleManagementError } from "@arclivo/permissions/server";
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
    return NextResponse.json({ roles: await listSchoolRoles(actor) });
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
    const role = await createCustomSchoolRole(actor, body.value);
    return NextResponse.json({ role }, { status: 201 });
  } catch (error) {
    return respondError(error);
  }
}
