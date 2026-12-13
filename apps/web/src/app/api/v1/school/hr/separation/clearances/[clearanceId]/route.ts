import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { finalizeSeparationAccessRevocation, updateExitClearanceChecklistItem } from "@/server/hrms/hrms-lifecycle-comp.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest, context: { params: Promise<{ clearanceId: string }> }) {
  try {
    const { clearanceId } = await context.params;
    const body = await request.json();
    const updated = await updateExitClearanceChecklistItem(clearanceId, body);
    return successResponse(updated);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const separationId = new URL(request.url).searchParams.get("separationId");
    if (!separationId) {
      return errorResponse("INVALID_QUERY", "separationId query parameter is required.", 400);
    }
    const finalized = await finalizeSeparationAccessRevocation(separationId);
    return successResponse(finalized);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
