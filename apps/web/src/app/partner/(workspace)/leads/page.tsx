import { PageContainer, PageHeader } from "@arclivo/ui";
import { SalesLeadsWorkspace } from "@/features/sales/SalesLeadsWorkspace";

export default async function PartnerLeadsPage({ searchParams }: { searchParams: Promise<{ create?: string }> }) {
  return <PageContainer className="space-y-5">
    <PageHeader title="My school leads" description="Track your assigned schools, contact history and next actions." />
    <SalesLeadsWorkspace initialCreate={(await searchParams).create === "1"} partnerMode />
  </PageContainer>;
}
