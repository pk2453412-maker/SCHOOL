import { NextResponse, type NextRequest } from "next/server";
import {
  approvePermissionOverride,
  rejectPermissionOverride,
  revokePermissionOverride,
  RoleManagementError,
} from "@arclivo/permissions/server";
import { getVerifiedSchoolActor } from "../../../../../../server/authorization-context";
import { z } from "zod";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ overrideId: string; decision: string }> },
) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { overrideId, decision } = await context.params;
  if (!z.uuid().safeParse(overrideId).success) {
    return NextResponse.json({ error: "Invalid override identifier." }, { status: 400 });
  }
  if (!["approve", "reject", "revoke"].includes(decision)) {
    return NextResponse.json({ error: "Unsupported override action." }, { status: 404 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }
  try {
    const result =
      decision === "approve"
        ? await approvePermissionOverride(actor, overrideId, body)
        : decision === "reject"
          ? await rejectPermissionOverride(actor, overrideId, body)
          : await revokePermissionOverride(actor, overrideId, body);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof RoleManagementError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
