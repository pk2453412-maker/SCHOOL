import { NextResponse } from "next/server";
import { exportDeliveryReportCsv } from "@/server/communication/campaigns-dispatch.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const csv = await exportDeliveryReportCsv();
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="communication-delivery-report.csv"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
