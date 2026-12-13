import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { executeSavedReport } from "@/server/analytics/reports.service";
import type { AnalyticsQuerySpec } from "@arclivo/analytics";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = (await req.json().catch(() => ({}))) as { filters?: AnalyticsQuerySpec["filters"] };
    return successResponse(await executeSavedReport(id, body.filters));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
