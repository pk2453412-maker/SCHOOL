import { ParentLeavePanel } from "@/features/self-service/ParentLeavePanel";
import { ParentPageHeader } from "@/features/parent-portal/ParentPrimitives";

export const dynamic = "force-dynamic";

export default function ParentLeavePage() {
  return (
    <div className="max-w-6xl space-y-5">
      <ParentPageHeader
        title="Leave Requests"
        subtitle="Send a request to the school and track its approval."
      />
      <ParentLeavePanel />
    </div>
  );
}
