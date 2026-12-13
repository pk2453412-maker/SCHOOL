import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  getWorkflowDetails,
  setWorkflowActivationState,
  updateWorkflowDraftGraph,
} from "@/server/automation/workflow-registry.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    return successResponse(await getWorkflowDetails(id));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = await request.json();
    return successResponse(await updateWorkflowDraftGraph(id, body));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    return successResponse(await setWorkflowActivationState(id, "ARCHIVE"));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
