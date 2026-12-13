import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { BulkUpdateManager } from "@/features/mobile-app-management/BulkUpdateManager";

export const dynamic = "force-dynamic";

export default async function BulkUpdatesPage() {
  if (!(await getVerifiedPlatformActor())) return <AccessDeniedState />;
  return <PageContainer className="space-y-5">
    <PageHeader title="Bulk application updates" description="Prepare builds and PWA releases, then review results for each school." />
    <BulkUpdateManager />
  </PageContainer>;
}
