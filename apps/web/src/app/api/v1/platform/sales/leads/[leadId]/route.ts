import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  assignSalesLead,
  getSalesLeadDetail,
  updateSalesLeadWorkflow,
} from "@/server/marketing/sales-crm.service";
import {
  parseSalesJsonBody,
  requirePlatformSalesActor,
  respondSalesApiError,
} from "@/server/marketing/sales-api-handler";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ leadId: string }> },
) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  try {
    const { leadId } = await context.params;
    const detail = await getSalesLeadDetail(actor, leadId);
    return successResponse(detail);
  } catch (err) {
    return respondSalesApiError(err, "SALES_LEAD_FETCH_FAILED", "Failed to inspect lead.");
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ leadId: string }> },
) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;

  try {
    const { leadId } = await context.params;
    const updated = await assignSalesLead(actor, leadId, parsed.data);
    return successResponse(updated);
  } catch (err) {
    return respondSalesApiError(err, "SALES_ASSIGN_FAILED", "Failed to assign lead.");
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ leadId: string }> },
) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;

  try {
    const { leadId } = await context.params;
    const updated = await updateSalesLeadWorkflow(actor, leadId, parsed.data);
    return successResponse(updated);
  } catch (err) {
    return respondSalesApiError(err, "SALES_UPDATE_FAILED", "Failed to update lead workflow.");
  }
}
