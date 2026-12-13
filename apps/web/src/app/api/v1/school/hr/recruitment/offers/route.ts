import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { createEmploymentOfferLetter, transitionEmploymentOffer } from "@/server/hrms/hrms-recruitment.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const created = await createEmploymentOfferLetter(body);
    return successResponse(created, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as { offerId?: string; toStatus?: string };
    if (!body.offerId) {
      return errorResponse("INVALID_INPUT", "offerId is required.", 400);
    }
    const updated = await transitionEmploymentOffer(body.offerId, { toStatus: body.toStatus });
    return successResponse(updated);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
