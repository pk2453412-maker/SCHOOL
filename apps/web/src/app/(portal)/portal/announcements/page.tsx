import { PageContainer, PageHeader } from "@arclivo/ui";
import { CommunicationPortalSection } from "@/features/communication";

export const dynamic = "force-dynamic";

export default function SchoolAnnouncementsPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="School Announcements"
        description="Targeted staff, class, student, and emergency announcements with acknowledgement tracking."
      />
      <CommunicationPortalSection mode="ANNOUNCEMENTS" />
    </PageContainer>
  );
}
