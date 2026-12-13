import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { getHrReportsAndAnalytics } from "@/server/hrms/hrms-lifecycle-comp.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const reportType = new URL(request.url).searchParams.get("type") || undefined;
    const data = await getHrReportsAndAnalytics(reportType);
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
