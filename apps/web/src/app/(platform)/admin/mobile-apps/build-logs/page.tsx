import Link from "next/link";
import { AccessDeniedState, Button, PageContainer, PageHeader } from "@arclivo/ui";
import { BuildQueueTable } from "@/features/mobile-admin/BuildOperationsPanels";
import { authorizeAnyPlatformPagePermission } from "@/server/platform/platform-page-guard";

export const dynamic = "force-dynamic";

export default async function MobileAppsBuildLogsPage() {
  if (
    !(await authorizeAnyPlatformPagePermission([
      "platform.mobile_apps.view_build_logs",
      "platform.mobile.view",
    ]))
  ) {
    return <AccessDeniedState />;
  }
  return (
    <PageContainer className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageHeader
          title="Sanitized build logs"
          description="Inspect redacted stage logs for white-label school APK and PWA generation jobs."
        />
        <Button asChild variant="outline">
          <Link href="/admin/mobile-apps">Back to applications</Link>
        </Button>
      </div>
      <BuildQueueTable mode="logs" />
    </PageContainer>
  );
}
