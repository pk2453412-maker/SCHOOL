import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { CompanyFinanceError, getCompanyFinanceStatement } from "@/server/platform/company-finance.service";
import { FinanceToolbar, InvalidFinanceFilters } from "@/features/platform/finance-toolbar";
import { FinanceStatement } from "@/features/platform/finance-statement";
import { readFinancePeriod, type FinanceParams } from "@/features/platform/finance-period";

export const dynamic = "force-dynamic";

export default async function CompanyProfitAndLossPage({ searchParams }: { searchParams: Promise<FinanceParams> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const period = readFinancePeriod(await searchParams);
  if (!period) return <InvalidFinanceFilters view="profit-loss" />;
  let rows;
  try {
    rows = await getCompanyFinanceStatement(actor, period);
  } catch (error) {
    if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
  return <PageContainer className="space-y-5">
    <PageHeader title="Recorded profit & loss" description="Company journal and partner ledger activity by currency. Dates are inclusive in UTC." />
    <FinanceToolbar period={period} view="profit-loss" />
    <FinanceStatement period={period} rows={rows} detailed />
  </PageContainer>;
}
