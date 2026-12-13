import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { triggerWorkflowRun } from "@/server/automation/workflow-runtime.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = (await request.json().catch(() => ({}))) as { payload?: Record<string, unknown> };
    return successResponse(
      await triggerWorkflowRun(id, { dryRun: true, payload: body.payload ?? {} }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
