import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { transitionCandidatePipelineStage } from "@/server/hrms/hrms-recruitment.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const updated = await transitionCandidatePipelineStage(id, body);
    return successResponse(updated);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
