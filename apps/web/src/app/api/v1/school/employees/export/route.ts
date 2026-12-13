import { NextResponse, type NextRequest } from "next/server";
import { exportEmployeesAuthorized } from "@/server/hrms/hrms-org.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    const rawFormat = (sp.get("format") ?? "CSV").toUpperCase();
    const format: "CSV" | "XLSX" | "PDF" = rawFormat === "XLSX" ? "XLSX" : rawFormat === "PDF" ? "PDF" : "CSV";
    const includeCompensation = sp.get("includeCompensation") === "1";
    const branchId = sp.get("branchId") || null;
    const status = sp.get("status") || null;

    const result = await exportEmployeesAuthorized({ format, includeCompensation, branchId, status });
    return new NextResponse(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        "Content-Type": result.mimeType,
        "Content-Disposition": `attachment; filename="${result.fileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
