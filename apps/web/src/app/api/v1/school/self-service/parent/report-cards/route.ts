import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { listVerifiedGuardianReportCards } from "@/server/examinations/report-cards.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(request: NextRequest) {
  try {
    const reportCards = await listVerifiedGuardianReportCards(request.nextUrl.searchParams.get("studentId"));
    const response = successResponse({ reportCards });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
