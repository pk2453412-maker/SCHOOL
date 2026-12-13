import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { previewAudienceEligibility } from "@/server/communication/templates-consent.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    return successResponse(await previewAudienceEligibility(body));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
