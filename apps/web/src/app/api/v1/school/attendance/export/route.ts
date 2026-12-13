import { NextRequest, NextResponse } from "next/server";
import { errorResponse } from "@/server/api-response";
import { generateAttendanceReportExport } from "@/server/attendance/attendance-employee.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const branchId = sp.get("branchId");
    const yearMonth = sp.get("yearMonth") ?? new Date().toISOString().slice(0, 7);
    const format = (sp.get("format") ?? "csv") as "pdf" | "csv" | "xlsx";
    const reportKind = (sp.get("kind") ?? "EMPLOYEE_REGISTER") as
      | "EMPLOYEE_REGISTER"
      | "CLASS_REGISTER"
      | "FINALIZED_PAYROLL_STATEMENT";

    if (!branchId) {
      return errorResponse("BRANCH_REQUIRED", "branchId query parameter is required.", 400);
    }

    const res = await generateAttendanceReportExport({
      branchId,
      yearMonth,
      reportKind,
      format,
    });

    return new NextResponse(new Uint8Array(res.buffer), {
      status: 200,
      headers: {
        "Content-Type": res.mimeType,
        "Content-Disposition": `attachment; filename="${res.fileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
