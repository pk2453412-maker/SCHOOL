import { NextResponse, type NextRequest } from "next/server";
import {
  approveSupportAccess,
  rejectSupportAccess,
  revokeSupportAccess,
  SupportAccessError,
} from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "../../../../../../server/authorization-context";
import { z } from "zod";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ grantId: string; decision: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const { grantId, decision } = await context.params;
  if (!z.uuid().safeParse(grantId).success) {
    return NextResponse.json({ error: "Invalid support grant identifier." }, { status: 400 });
  }
  if (!["approve", "reject", "revoke"].includes(decision)) {
    return NextResponse.json({ error: "Unsupported support-access action." }, { status: 404 });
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
        ? await approveSupportAccess(actor, grantId, body)
        : decision === "reject"
          ? await rejectSupportAccess(actor, grantId, body)
          : await revokeSupportAccess(actor, grantId, body);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof SupportAccessError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
