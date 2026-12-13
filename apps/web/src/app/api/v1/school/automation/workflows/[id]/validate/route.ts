import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { validateStoredWorkflow } from "@/server/automation/workflow-registry.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    return successResponse(await validateStoredWorkflow(id));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
