import { NextRequest, NextResponse } from "next/server";
import { exportPayrollRunRegister } from "@/server/payroll/payroll.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const format = req.nextUrl.searchParams.get("format")?.toUpperCase() === "XLSX" ? "XLSX" : "CSV";
    const exported = await exportPayrollRunRegister(id, format);
    const buf = Buffer.from(exported.base64, "base64");
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type":
          format === "CSV"
            ? "text/csv"
            : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="payroll-register.${format.toLowerCase()}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
