import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { getExecutionDetails } from "@/server/automation/workflow-runtime.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    return successResponse(await getExecutionDetails(id));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
