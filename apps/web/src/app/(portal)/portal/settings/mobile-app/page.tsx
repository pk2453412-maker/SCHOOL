import { AccessDeniedState, PageContainer, PageHeader, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import { getSchoolAppSettings } from "@/server/school-app-settings";
import { DownloadAnalyticsDashboard } from "@/features/mobile-app-management/DownloadAnalyticsDashboard";
import { CopyDownloadLink } from "@/features/mobile-app-management/CopyDownloadLink";

export const dynamic = "force-dynamic";

export default async function SchoolAppSettingsPage() {
  const settings = await getSchoolAppSettings();
  if (!settings) return <AccessDeniedState />;
  const { app, releases, origin, published } = settings;
  return <PageContainer className="space-y-4 py-5">
    <PageHeader title={app?.applicationName ?? "School application"} description="Published releases, installation materials, and observed download activity." />
    <Card>
      <CardHeader><CardTitle>Installation</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        <p>Android: {published?.androidVersion ?? "Unavailable"}</p>
        <p>iPhone: {published?.iphoneVersion ?? "Unavailable"}</p>
        {origin && <ul className="space-y-2 underline">
          <li><a href={origin + "/download-app"}>Open school download page</a></li>
          <li><CopyDownloadLink href={origin + "/download-app"} /></li>
          {published?.androidVersion && <li><a href={origin + "/download-app/android"}>Android installation</a></li>}
          {published?.iphoneVersion && <li><a href={origin + "/download-app/iphone"}>iPhone installation</a></li>}
          {(["general", "android", "iphone"] as const).map(purpose => <li key={purpose}>
            {purpose === "general" ? "Download page" : purpose === "android" ? "Android" : "iPhone"} QR:{" "}
            <a href={`/api/v1/school/mobile-app/print?purpose=${purpose}&format=png`}>PNG</a>{" · "}
            <a href={`/api/v1/school/mobile-app/print?purpose=${purpose}&format=svg`}>SVG</a>
          </li>)}
          <li><a href="/api/v1/school/mobile-app/print?format=pdf">Download A4 poster</a></li>
        </ul>}
        <a className="inline-block underline" href="/portal/support/tickets/new">Request an application update or branding change</a>
      </CardContent>
    </Card>
    <Card><CardHeader><CardTitle>Recent releases</CardTitle></CardHeader><CardContent>
      {releases.length ? <ul>{releases.map((release, i) => <li key={i}>{release.platform} · {release.version} · {release.status}</li>)}</ul> : "No releases recorded."}
    </CardContent></Card>
    <DownloadAnalyticsDashboard endpoint="/api/v1/school/mobile-app/analytics" />
  </PageContainer>;
}
