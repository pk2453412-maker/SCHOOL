import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { requestHostelParentConsent } from "@/server/operations/hostel-consent.service";
export async function POST(request: NextRequest) {
  try {
    return successResponse(await requestHostelParentConsent(await request.json()), 201);
  } catch (e) {
    return handleSchoolApiError(e);
  }
}
