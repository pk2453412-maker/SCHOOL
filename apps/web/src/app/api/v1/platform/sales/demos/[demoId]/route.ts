import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  parseSalesJsonBody,
  requirePlatformSalesActor,
  respondSalesApiError,
} from "@/server/marketing/sales-api-handler";
import { getSalesDemoDetail, updateSalesDemo } from "@/server/marketing/sales-workspace.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ demoId: string }> },
) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  try {
    const { demoId } = await context.params;
    const detail = await getSalesDemoDetail(actor, demoId);
    return successResponse(detail);
  } catch (err) {
    return respondSalesApiError(err, "SALES_DEMO_FETCH_FAILED", "Failed to inspect demo request.");
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ demoId: string }> },
) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;

  try {
    const { demoId } = await context.params;
    const updated = await updateSalesDemo(actor, demoId, parsed.data);
    return successResponse(updated);
  } catch (err) {
    return respondSalesApiError(err, "SALES_DEMO_UPDATE_FAILED", "Failed to update demo request.");
  }
}
