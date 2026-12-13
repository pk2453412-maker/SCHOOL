import { NextResponse, type NextRequest } from "next/server";
import { revokePlatformRole, PlatformRoleManagementError } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "../../../../../../server/authorization-context";
import { z } from "zod";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ assignmentId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { assignmentId } = await context.params;
  if (!z.uuid().safeParse(assignmentId).success) {
    return NextResponse.json({ error: "Invalid assignment identifier." }, { status: 400 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  try {
    return NextResponse.json(await revokePlatformRole(actor, { ...body, assignmentId }));
  } catch (error) {
    if (error instanceof PlatformRoleManagementError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
