import { notFound } from "next/navigation";
import { PageContainer, PageHeader } from "@arclivo/ui";
import { DevAttendancePlayground } from "@/features/attendance";

export const dynamic = "force-dynamic";

export default function DevAttendancePage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return (
    <PageContainer className="space-y-5 py-6">
      <PageHeader
        title="Phase 20 Attendance & Leave Verification Playground"
        description="Interactive calculation & workflow verification across three fictional school scenarios (non-production only)."
      />
      <DevAttendancePlayground />
    </PageContainer>
  );
}
