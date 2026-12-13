import { PageContainer, PageHeader } from "@arclivo/ui";
import { AutomationPortalSection } from "@/features/automation";

export const dynamic = "force-dynamic";

export default function AutomationTemplatesPage() {
  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Automation Template Gallery"
        description="50 built-in school ERP workflows across Admissions, Attendance, Fees, HR, Exams, LMS, Transport, Library, Hostel & Inventory."
      />
      <AutomationPortalSection mode="TEMPLATES" />
    </PageContainer>
  );
}
