import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  parseSalesJsonBody,
  requirePlatformSalesActor,
  respondSalesApiError,
} from "@/server/marketing/sales-api-handler";
import {
  getSalesOnboardingDetail,
  updateSalesOnboarding,
} from "@/server/marketing/sales-workspace.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ onboardingId: string }> },
) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  try {
    const { onboardingId } = await context.params;
    const detail = await getSalesOnboardingDetail(actor, onboardingId);
    return successResponse(detail);
  } catch (err) {
    return respondSalesApiError(
      err,
      "SALES_ONBOARDING_FETCH_FAILED",
      "Failed to load onboarding record.",
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ onboardingId: string }> },
) {
  const { actor, unauthorizedResponse } = await requirePlatformSalesActor();
  if (!actor) return unauthorizedResponse;

  const parsed = await parseSalesJsonBody(request);
  if (!parsed.ok) return parsed.response;

  try {
    const { onboardingId } = await context.params;
    const updated = await updateSalesOnboarding(actor, onboardingId, parsed.data);
    return successResponse(updated);
  } catch (err) {
    return respondSalesApiError(
      err,
      "SALES_ONBOARDING_UPDATE_FAILED",
      "Failed to update onboarding record.",
    );
  }
}
