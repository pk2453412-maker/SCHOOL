import { SelectedChildMeetings } from "@/features/self-service/ParentMeetingsPanel";
import { ParentPageHeader } from "@/features/parent-portal/ParentPrimitives";

export const dynamic = "force-dynamic";

export default function ParentMeetingsPage() {
  return (
    <div className="max-w-4xl space-y-5">
      <ParentPageHeader
        title="Parent-Teacher Meetings"
        subtitle="View published meeting sessions, book available teacher slots, and manage your confirmed bookings."
      />
      <SelectedChildMeetings />
    </div>
  );
}
