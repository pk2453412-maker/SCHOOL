import { NextResponse, type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { runAcademicReport } from "@/server/academics/academics-faculty-calendar.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    const reportKey = sp.get("report") ?? "class_strength";
    const format = (sp.get("format") as "json" | "csv" | "xlsx") ?? "json";
    const res = await runAcademicReport(reportKey, format);

    if (format === "csv" && "content" in res) {
      return new NextResponse(res.content, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${reportKey}.csv"`,
        },
      });
    }
    if (format === "xlsx" && "base64" in res && typeof res.base64 === "string") {
      return new NextResponse(Uint8Array.from(Buffer.from(res.base64, "base64")), {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${reportKey}.xlsx"`,
        },
      });
    }
    return successResponse(res);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
