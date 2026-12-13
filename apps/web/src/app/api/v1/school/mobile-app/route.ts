import { errorResponse, successResponse } from "@/server/api-response";
import { getSchoolAppSettings } from "@/server/school-app-settings";

export async function GET() {
  const settings = await getSchoolAppSettings();
  if (!settings) return errorResponse("FORBIDDEN", "School application access denied.", 403);
  const result = successResponse({ application: settings.app, releases: settings.releases,
    downloadUrl: settings.origin ? settings.origin + "/download-app" : null,
    androidVersion: settings.published?.androidVersion ?? null, iphoneVersion: settings.published?.iphoneVersion ?? null });
  result.headers.set("Cache-Control", "private, no-store");
  return result;
}
