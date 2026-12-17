import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  parseSalesJsonBody,
  requirePlatformSalesActor,
  respondSalesApiError,
} from "@/server/marketing/sales-api-handler";
import {
  getSalesProspectDetail,
  updateSalesProspect,
} from "@/server/marketing/sales-workspace.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ prospectId: string }> },
) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  try {
    const { prospectId } = await context.params;
    const detail = await getSalesProspectDetail(actor, prospectId);
    return successResponse(detail);
  } catch (err) {
    return respondSalesApiError(err, "SALES_PROSPECT_FETCH_FAILED", "Failed to inspect prospect.");
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ prospectId: string }> },
) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;

  try {
    const { prospectId } = await context.params;
    const updated = await updateSalesProspect(actor, prospectId, parsed.data);
    return successResponse(updated);
  } catch (err) {
    return respondSalesApiError(err, "SALES_PROSPECT_UPDATE_FAILED", "Failed to update prospect.");
  }
}
