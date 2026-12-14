import { type NextRequest } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import {
  assignSalesLead,
  getSalesLeadDetail,
  SalesCrmError,
  updateSalesLeadWorkflow,
} from "@/server/marketing/sales-crm.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ leadId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);

  try {
    const { leadId } = await context.params;
    const detail = await getSalesLeadDetail(actor, leadId);
    return successResponse(detail);
  } catch (err) {
    if (err instanceof SalesCrmError) return errorResponse(err.code, err.message, err.status);
    return errorResponse("SALES_LEAD_FETCH_FAILED", "Failed to inspect lead.", 500);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ leadId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);

  try {
    const { leadId } = await context.params;
    const body: unknown = await request.json();
    const updated = await assignSalesLead(actor, leadId, body);
    return successResponse(updated);
  } catch (err) {
    if (err instanceof SalesCrmError) return errorResponse(err.code, err.message, err.status);
    return errorResponse("SALES_ASSIGN_FAILED", "Failed to assign lead.", 400);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ leadId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);

  try {
    const { leadId } = await context.params;
    const body: unknown = await request.json();
    const updated = await updateSalesLeadWorkflow(actor, leadId, body);
    return successResponse(updated);
  } catch (err) {
    if (err instanceof SalesCrmError) return errorResponse(err.code, err.message, err.status);
    return errorResponse("SALES_UPDATE_FAILED", "Failed to update lead workflow.", 400);
  }
}
