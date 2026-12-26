import { AccessDeniedState } from "@arclivo/ui";
import { AdminPartnerDisputesWorkspace } from "@/features/sales/PartnerFinancialWorkspace";
import { authorizeAnyPlatformPagePermission } from "@/server/platform/platform-page-guard";

export const dynamic = "force-dynamic";

export default async function AdminPartnerFinancialDisputesPage() {
  if (!(await authorizeAnyPlatformPagePermission(["platform.billing.manage"]))) {
    return <AccessDeniedState />;
  }
  return <AdminPartnerDisputesWorkspace />;
}
