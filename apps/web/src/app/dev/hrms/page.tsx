import { notFound } from "next/navigation";
import { PageContainer, PageHeader } from "@arclivo/ui";
import { DevHrmsPlayground } from "@/features/hrms";

export const dynamic = "force-dynamic";

export default function DevHrmsPlaygroundPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return (
    <PageContainer className="space-y-5 py-6">
      <PageHeader
        title="Phase 18 HRMS Development Playground"
        description="Multi-tenant UI verification across Sunrise Public School, Green Valley Academy, and National Demo School."
      />
      <DevHrmsPlayground />
    </PageContainer>
  );
}
