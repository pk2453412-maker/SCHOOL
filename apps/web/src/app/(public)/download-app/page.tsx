import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { SchoolAppDownloadPage } from "@/features/mobile-app-management/SchoolAppDownloadPage";
import { recordPublicAppEvent, resolvePublicSchoolApplication } from "@/server/mobile-app-distribution.service";

export const dynamic = "force-dynamic";

export default async function DownloadAppPage() {
  const requestHeaders = await headers();
  const hostname = requestHeaders.get("x-arclivo-public-hostname");
  if (!hostname) notFound();
  const app = await resolvePublicSchoolApplication(hostname);
  if (!app) notFound();
  if (requestHeaders.get("sec-gpc") !== "1" && requestHeaders.get("dnt") !== "1") {
    void recordPublicAppEvent({ schoolId: app.schoolId, applicationId: app.applicationId, eventType: "DOWNLOAD_PAGE_VIEW" }).catch(() => undefined);
  }
  return <SchoolAppDownloadPage app={app} origin={`https://${hostname}`} userAgent={requestHeaders.get("user-agent") ?? ""} />;
}
