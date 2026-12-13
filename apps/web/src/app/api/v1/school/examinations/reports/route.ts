import { NextRequest, NextResponse } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getExaminationAnalyticsAndExports } from "@/server/examinations/marks-results.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const examinationId = sp.get("examinationId");
    if (!examinationId) {
      return errorResponse("INVALID_PARAMS", "examinationId query parameter is required.", 400);
    }
    const format = sp.get("format");
    const result = await getExaminationAnalyticsAndExports(examinationId, format === "csv");

    if (format === "csv" && result.csv) {
      return new NextResponse(result.csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="tabulation-${examinationId}.csv"`,
          "Cache-Control": "private, no-store",
        },
      });
    }
    return successResponse(result);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
