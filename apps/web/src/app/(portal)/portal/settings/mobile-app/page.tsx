import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getSchoolAppSettings } from "@/server/school-app-settings";
import { SchoolAppSettings } from "@/features/mobile-app-management/components";
import { DownloadAnalyticsDashboard } from "@/features/mobile-app-management/DownloadAnalyticsDashboard";

export const dynamic = "force-dynamic";

export default async function SchoolAppSettingsPage() {
  const settings = await getSchoolAppSettings();
  if (!settings) return <AccessDeniedState />;
  const { app, releases, origin, published } = settings;
  return (
    <PageContainer className="space-y-4 py-5">
      <PageHeader
        title={app?.applicationName ?? "School application"}
        description="Published releases, installation materials, QR codes, A4 poster, and observed download activity."
      />
      <SchoolAppSettings
        applicationName={app?.applicationName ?? "School application"}
        origin={origin}
        androidVersion={published?.androidVersion ?? null}
        iphoneVersion={published?.iphoneVersion ?? null}
        releases={releases}
      />
      <DownloadAnalyticsDashboard endpoint="/api/v1/school/mobile-app/analytics" />
    </PageContainer>
  );
}
