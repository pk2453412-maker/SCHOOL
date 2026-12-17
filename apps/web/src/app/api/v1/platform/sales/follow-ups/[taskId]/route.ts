import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  parseSalesJsonBody,
  requirePlatformSalesActor,
  respondSalesApiError,
} from "@/server/marketing/sales-api-handler";
import { updateSalesFollowUp } from "@/server/marketing/sales-workspace.service";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ taskId: string }> },
) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;

  try {
    const { taskId } = await context.params;
    const updated = await updateSalesFollowUp(actor, taskId, parsed.data);
    return successResponse(updated);
  } catch (err) {
    return respondSalesApiError(err, "SALES_FOLLOWUP_UPDATE_FAILED", "Failed to update follow-up.");
  }
}
