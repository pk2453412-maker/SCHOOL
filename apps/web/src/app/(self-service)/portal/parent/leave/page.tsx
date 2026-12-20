import { ParentLeavePanel } from "@/features/self-service/ParentLeavePanel";
import { ParentPageHeader } from "@/features/parent-portal/ParentPrimitives";

export const dynamic = "force-dynamic";

export default function ParentLeavePage() {
  return (
    <div className="max-w-4xl space-y-5">
      <ParentPageHeader
        title="Leave Requests"
        subtitle="Apply for leave for a verified child. Every request goes through the school's approval workflow."
      />
      <ParentLeavePanel />
    </div>
  );
}
