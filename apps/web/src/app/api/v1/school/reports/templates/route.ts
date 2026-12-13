import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listReportTemplatesCatalog } from "@/server/analytics/reports.service";
import type { ReportTemplateCategory } from "@arclivo/reporting";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const category = req.nextUrl.searchParams.get("category") as ReportTemplateCategory | null;
    return successResponse(await listReportTemplatesCatalog(category ?? undefined));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
