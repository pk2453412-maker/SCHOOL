import { NextRequest, NextResponse } from "next/server";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { downloadReportExport } from "@/server/analytics/reports.service";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, context: { params: Promise<{ exportId: string }> }) {
  try {
    const { exportId } = await context.params;
    const file = await downloadReportExport(exportId);
    const safeFileName = file.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    return new NextResponse(new Uint8Array(file.bytes), {
      status: 200,
      headers: {
        "Content-Type": file.mimeType,
        "Content-Disposition": `attachment; filename="${safeFileName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
