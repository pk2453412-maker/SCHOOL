import type { Metadata } from "next";
import { Card, CardContent, PageContainer, PageHeader } from "@arclivo/ui";
import { SchoolInvitationAcceptance } from "@/features/platform/school-invitation";

export const metadata: Metadata = {
  title: "Accept school invitation",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function AcceptSchoolInvitationPage() {
  return <PageContainer className="mx-auto max-w-xl space-y-4 py-12">
    <PageHeader title="Accept school invitation" description="Activate your access as a school owner or administrator." />
    <Card><CardContent><SchoolInvitationAcceptance /></CardContent></Card>
  </PageContainer>;
}
