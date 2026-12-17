import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  parseSalesJsonBody,
  requirePlatformSalesActor,
  respondSalesApiError,
} from "@/server/marketing/sales-api-handler";
import { convertLeadToProspect } from "@/server/marketing/sales-workspace.service";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ leadId: string }> },
) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  let payload: unknown = {};
  const text = await request.text();
  if (text.trim()) {
    try {
      payload = JSON.parse(text);
    } catch {
      const parsed = await parseSalesJsonBody(new Request(request.url, { method: "POST", body: text }));
      if (!parsed.ok) return parsed.response;
    }
  }

  try {
    const { leadId } = await context.params;
    const prospect = await convertLeadToProspect(actor, leadId, payload);
    return successResponse(prospect, 201);
  } catch (err) {
    return respondSalesApiError(err, "SALES_PROSPECT_CONVERT_FAILED", "Failed to convert lead to prospect.");
  }
}
