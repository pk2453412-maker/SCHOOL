import { notFound } from "next/navigation";
import { PageContainer, PageHeader } from "@arclivo/ui";
import { DevAcademicsPlayground } from "@/features/academics";

export const dynamic = "force-dynamic";

export default function DevAcademicsPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return (
    <PageContainer className="space-y-5 py-6">
      <PageHeader
        title="Phase 19 Academics & Automatic Timetable Playground"
        description="Deterministic self-hosted constraint solver verification across fictional multi-tenant schools A, B, and C."
      />
      <DevAcademicsPlayground />
    </PageContainer>
  );
}
