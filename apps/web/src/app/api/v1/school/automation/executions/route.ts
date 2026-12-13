import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { listExecutions } from "@/server/automation/workflow-runtime.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    return successResponse(
      await listExecutions({
        status: sp.get("status") ?? undefined,
        workflowId: sp.get("workflowId") ?? undefined,
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
