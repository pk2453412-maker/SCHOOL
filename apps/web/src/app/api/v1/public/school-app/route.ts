import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { resolvePublicSchoolApplication } from "@/server/mobile-app-distribution.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const hostname = request.headers.get("x-arclivo-public-hostname");
  const app = hostname ? await resolvePublicSchoolApplication(hostname) : null;
  if (!app) return errorResponse("APPLICATION_UNAVAILABLE", "No published school application is available.", 404);
  const origin = `https://${hostname}`;
  const response = successResponse({
    schoolName: app.schoolName,
    applicationName: app.applicationName,
    description: app.description,
    logoUrl: app.logoUrl,
    features: app.features,
    supportEmail: app.supportEmail,
    supportPhone: app.supportPhone,
    privacyPolicyUrl: app.privacyPolicyUrl,
    termsUrl: app.termsUrl,
    poweredByEnabled: app.poweredByEnabled,
    android: {
      available: Boolean(app.androidReleaseId),
      version: app.androidVersion,
      sizeBytes: app.androidSizeBytes === null ? null : Number(app.androidSizeBytes),
      downloadUrl: app.androidReleaseId ? `${origin}/api/v1/public/school-app/android/download` : null,
    },
    iphone: {
      available: Boolean(app.iphoneReleaseId && app.pwaStartUrl),
      version: app.iphoneVersion,
      installationUrl: app.iphoneReleaseId ? `${origin}/download-app/iphone` : null,
      openUrl: app.pwaStartUrl ? new URL(app.pwaStartUrl, origin).toString() : null,
    },
  });
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Vary", "Host, X-Arclivo-Public-Hostname");
  return response;
}
