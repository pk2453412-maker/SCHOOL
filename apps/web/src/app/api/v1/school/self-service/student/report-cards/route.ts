import { NextResponse } from "next/server";
import { successResponse } from "@/server/api-response";
import { listOwnAuthorizedReportCards } from "@/server/examinations/report-cards.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const reportCards = await listOwnAuthorizedReportCards();
    return successResponse({ reportCards });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
