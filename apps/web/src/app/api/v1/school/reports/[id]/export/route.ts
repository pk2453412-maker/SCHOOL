import { NextRequest } from "next/server";
import { z } from "zod";
import { $Enums } from "@arclivo/database/client";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { exportSavedReport } from "@/server/analytics/reports.service";

export const dynamic = "force-dynamic";

const exportSchema = z.object({
  format: z.enum(["CSV", "XLSX", "PDF"]).default("PDF"),
});

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = exportSchema.parse(await req.json().catch(() => ({})));
    return successResponse(await exportSavedReport(id, $Enums.ReportExportFormat[body.format]), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
