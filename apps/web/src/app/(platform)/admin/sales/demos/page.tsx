import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesDemosWorkspace } from "@/features/sales/SalesDemosWorkspace";
import {
  checkSalesPageAuthorization,
  renderSalesAccessDenied,
} from "@/server/marketing/sales-page-guard";

export const dynamic = "force-dynamic";

export default async function AdminSalesDemosPage({ searchParams }: { searchParams: Promise<{ create?: string }> }) {
  const access = await checkSalesPageAuthorization(["platform.sales.book_demos"]);
  if (!access.allowed) return renderSalesAccessDenied();

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Demo Requests"
        description="Coordinate requested and confirmed school platform demonstrations with clear status tracking."
      />
      <SalesDemosWorkspace initialCreate={(await searchParams).create === "1"} />
    </PageContainer>
  );
}
