import { NextResponse } from "next/server";
import { decideSchoolAccessReviewItem, RoleManagementError } from "@arclivo/permissions/server";
import { getVerifiedSchoolActor } from "../../../../../server/authorization-context";

async function readJson(request: Request): Promise<{ valid: true; value: unknown } | { valid: false }> {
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

export async function POST(
  request: Request,
  context: { params: Promise<{ itemId: string }> },
) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const body = await readJson(request);
  if (!body.valid) return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  const { itemId } = await context.params;
  try {
    return NextResponse.json({
      item: await decideSchoolAccessReviewItem(actor, itemId, body.value),
    });
  } catch (error) {
    return respondError(error);
  }
}
