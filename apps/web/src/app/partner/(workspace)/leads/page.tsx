import { PageContainer, PageHeader } from "@arclivo/ui";
import { redirect } from "next/navigation";
import { SalesLeadsWorkspace } from "@/features/sales/SalesLeadsWorkspace";

export default async function PartnerLeadsPage({ searchParams }: { searchParams: Promise<{ create?: string; q?: string }> }) {
  const params = await searchParams;
  if (params.create === "1") redirect("/partner/leads/new");
  const search = typeof params.q === "string" ? params.q.slice(0, 120) : "";
  return <PageContainer className="space-y-5">
    <PageHeader title="My leads" description="Track schools, contacts and next actions." />
    <SalesLeadsWorkspace key={search} initialSearch={search} partnerMode />
  </PageContainer>;
}
