import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  linkGuardianToStudent,
  updateGuardianRelationshipPermissions,
} from "@/server/students/guardian-account.service";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const linked = await linkGuardianToStudent(id, body);
    return successResponse(linked, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as { relationshipId?: string; permissions?: unknown };
    if (!body.relationshipId) {
      return errorResponse("INVALID_INPUT", "relationshipId is required.", 400);
    }
    const updated = await updateGuardianRelationshipPermissions(id, body.relationshipId, body.permissions ?? body);
    return successResponse(updated);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
