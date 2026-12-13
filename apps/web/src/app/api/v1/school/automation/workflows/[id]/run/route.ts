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
    const body = (await request.json().catch(() => ({}))) as {
      payload?: Record<string, unknown>;
      idempotencyKey?: string;
      serviceIdentityId?: string;
    };
    return successResponse(
      await triggerWorkflowRun(id, {
        dryRun: false,
        payload: body.payload ?? {},
        idempotencyKey: body.idempotencyKey,
        serviceIdentityId: body.serviceIdentityId,
      }),
      201,
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
