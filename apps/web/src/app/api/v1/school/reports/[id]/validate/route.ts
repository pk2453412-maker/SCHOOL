import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { validateSavedReportDefinition } from "@arclivo/reporting";
import { runAnalyticsTransaction } from "@/server/analytics/analytics-auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const res = await runAnalyticsTransaction(
      ["school.reports.view"],
      async (_tx, scope) => validateSavedReportDefinition(body, scope.permissions),
      { allowSuspendedSchoolReadOnly: true },
    );
    return successResponse({
      valid: true,
      definitionHash: res.definitionHash,
      dataset: res.queryPlan.dataset.datasetKey,
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
