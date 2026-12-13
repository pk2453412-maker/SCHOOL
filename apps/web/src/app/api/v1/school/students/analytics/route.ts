import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listSchoolStudentTransfers } from "@/server/students/student-core.service";
import { runStudentReportOrAnalytics } from "@/server/students/student-import-export-reports.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    const [report, transfers] = await Promise.all([
      runStudentReportOrAnalytics({
        reportKey: sp.get("reportKey") || "student_strength",
        branchId: sp.get("branchId") || undefined,
        academicSessionId: sp.get("academicSessionId") || undefined,
        className: sp.get("className") || undefined,
        fromDate: sp.get("fromDate") || undefined,
        toDate: sp.get("toDate") || undefined,
      }),
      sp.get("includeTransfers") === "true" ? listSchoolStudentTransfers(50) : Promise.resolve([]),
    ]);
    return successResponse({ ...report, transfers });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
