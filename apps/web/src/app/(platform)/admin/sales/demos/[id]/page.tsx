import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesDemoDetailWorkspace } from "@/features/sales/SalesDemoDetailWorkspace";
import {
  checkSalesPageAuthorization,
  renderSalesAccessDenied,
} from "@/server/marketing/sales-page-guard";

export const dynamic = "force-dynamic";

export default async function AdminSalesDemoDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const access = await checkSalesPageAuthorization(["platform.sales.book_demos"]);
  if (!access.allowed) return renderSalesAccessDenied();

  const { id } = await params;

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Demo Request Details"
        description="Review requested vs. confirmed demo timing, school requirements, notes, and outcome transitions."
      />
      <SalesDemoDetailWorkspace demoId={id} />
    </PageContainer>
  );
}
