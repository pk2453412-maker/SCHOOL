import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { getLmsAnalyticsAndProgress } from "@/server/lms/lms-operations.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const studentId = req.nextUrl.searchParams.get("studentId") ?? undefined;
    const analytics = await getLmsAnalyticsAndProgress(studentId);
    return successResponse({ analytics });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
