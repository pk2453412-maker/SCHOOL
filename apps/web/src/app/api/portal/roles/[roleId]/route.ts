import { NextResponse, type NextRequest } from "next/server";
import {
  archiveCustomSchoolRole,
  RoleManagementError,
  updateCustomSchoolRole,
} from "@arclivo/permissions/server";
import { getVerifiedSchoolActor } from "../../../../../server/authorization-context";
import { z } from "zod";

function respondError(error: unknown) {
  if (error instanceof RoleManagementError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  throw error;
}

async function readJson(request: NextRequest): Promise<{ valid: true; value: unknown } | { valid: false }> {
  try {
    return { valid: true, value: await request.json() };
  } catch {
    return { valid: false };
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ roleId: string }> },
) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { roleId } = await context.params;
  if (!z.uuid().safeParse(roleId).success) return NextResponse.json({ error: "Invalid role identifier." }, { status: 400 });
  const body = await readJson(request);
  if (!body.valid) return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  try {
    return NextResponse.json({ role: await updateCustomSchoolRole(actor, roleId, body.value) });
  } catch (error) {
    return respondError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ roleId: string }> },
) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { roleId } = await context.params;
  if (!z.uuid().safeParse(roleId).success) return NextResponse.json({ error: "Invalid role identifier." }, { status: 400 });
  try {
    return NextResponse.json(await archiveCustomSchoolRole(actor, roleId));
  } catch (error) {
    return respondError(error);
  }
}
