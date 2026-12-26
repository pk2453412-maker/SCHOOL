import { AccessDeniedState } from "@arclivo/ui";
import { AdminPayoutBatchesWorkspace } from "@/features/sales/PartnerFinancialWorkspace";
import { authorizeAnyPlatformPagePermission } from "@/server/platform/platform-page-guard";

export const dynamic = "force-dynamic";

export default async function AdminPayoutBatchesPage() {
  if (!(await authorizeAnyPlatformPagePermission(["platform.billing.manage"]))) {
    return <AccessDeniedState />;
  }
  return <AdminPayoutBatchesWorkspace />;
}
