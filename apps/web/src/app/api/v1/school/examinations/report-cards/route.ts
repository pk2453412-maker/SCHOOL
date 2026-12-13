import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { listAuthorizedReportCards } from "@/server/examinations/report-cards.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const reportCards = await listAuthorizedReportCards({
      examinationId: sp.get("examinationId") ?? undefined,
      studentId: sp.get("studentId") ?? undefined,
    });
    return successResponse({ reportCards });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
