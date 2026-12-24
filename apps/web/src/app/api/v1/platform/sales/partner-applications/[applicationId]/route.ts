import { successResponse } from "@/server/api-response";
import { parseSalesJsonBody, requirePlatformSalesActor, respondSalesApiError } from "@/server/marketing/sales-api-handler";
import { updateSalesPartnerApplication } from "@/server/marketing/sales-partner-application.service";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ applicationId: string }> }) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;
  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;
  try {
    return successResponse(await updateSalesPartnerApplication(actor, (await context.params).applicationId, parsed.data));
  } catch (error) {
    return respondSalesApiError(error, "PARTNER_APPLICATION_UPDATE_FAILED", "Could not update this partner application.");
  }
}
