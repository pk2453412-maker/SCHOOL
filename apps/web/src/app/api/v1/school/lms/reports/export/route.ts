import { NextResponse } from "next/server";
import { exportLmsTabulationCsvReport } from "@/server/lms/lms-operations.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const { csv } = await exportLmsTabulationCsvReport();
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="arclivo-lms-tabulation.csv"',
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
