import { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getExaminationAnalyticsAndExports } from "@/server/examinations/marks-results.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const examinationId = req.nextUrl.searchParams.get("examinationId");
    if (!examinationId) {
      return errorResponse("INVALID_PARAMS", "examinationId query parameter is required.", 400);
    }
    const result = await getExaminationAnalyticsAndExports(examinationId, false);
    return successResponse(result);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
