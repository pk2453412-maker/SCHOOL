import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  getSchoolNotificationPreferences,
  updateSchoolNotificationPreferences,
} from "@/server/school/school-erp.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    return successResponse(await getSchoolNotificationPreferences(actor));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  const body = await request.json().catch(() => null);
  if (!body) return errorResponse("INVALID_INPUT", "Invalid JSON body.", 400);
  try {
    return successResponse(await updateSchoolNotificationPreferences(actor, body));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
