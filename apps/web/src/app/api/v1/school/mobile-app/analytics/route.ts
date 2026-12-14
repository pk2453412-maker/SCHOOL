import { schoolAppAnalyticsWindow } from "@/server/school-app-analytics-window";
import { errorResponse, successResponse } from "@/server/api-response";
import { getSchoolAppSettings, loadSchoolAppAnalytics } from "@/server/school-app-settings";

export async function GET(request: Request) {
  const school = await getSchoolAppSettings("school.mobile_app.analytics.view");
  if (!school) return errorResponse("FORBIDDEN", "School analytics access denied.", 403);
  const window = schoolAppAnalyticsWindow(new URL(request.url).searchParams);
  if (!window) return errorResponse("INVALID_RANGE", "Choose a valid UTC date range of up to 366 days.", 400);
  const response = successResponse(await loadSchoolAppAnalytics(school.schoolId, window.start, window.end));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
