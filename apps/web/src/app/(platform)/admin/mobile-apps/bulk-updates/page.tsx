import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { BulkUpdateManager } from "@/features/mobile-app-management/BulkUpdateManager";
import { authorizeAnyPlatformPagePermission } from "@/server/platform/platform-page-guard";

export const dynamic = "force-dynamic";

export default async function BulkUpdatesPage() {
  if (
    !(await authorizeAnyPlatformPagePermission([
      "platform.mobile_apps.bulk_update",
      "platform.mobile.bulk_update",
    ]))
  ) {
    return <AccessDeniedState />;
  }
  return <PageContainer className="space-y-5">
    <PageHeader title="Bulk application updates" description="Prepare builds and PWA releases, then review results for each school." />
    <BulkUpdateManager />
  </PageContainer>;
}
