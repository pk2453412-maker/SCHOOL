import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { setWorkflowActivationState } from "@/server/automation/workflow-registry.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = (await request.json().catch(() => ({}))) as { reason?: string };
    return successResponse(await setWorkflowActivationState(id, "PAUSE", body.reason));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
