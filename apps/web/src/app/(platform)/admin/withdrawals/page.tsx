import { AccessDeniedState } from "@arclivo/ui";
import { AdminPartnerFinanceWorkspace } from "@/features/sales/PartnerFinancialWorkspace";
import { authorizeAnyPlatformPagePermission } from "@/server/platform/platform-page-guard";

export const dynamic = "force-dynamic";

export default async function AdminPartnerWithdrawalsPage() {
  if (!(await authorizeAnyPlatformPagePermission(["platform.billing.manage"]))) {
    return <AccessDeniedState />;
  }
  return <AdminPartnerFinanceWorkspace />;
}
