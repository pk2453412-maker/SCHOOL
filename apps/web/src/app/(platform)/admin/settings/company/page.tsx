import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { CompanyProfileForm } from "@/features/platform/company-settings-forms";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getCompanyProfile } from "@/server/platform/company-settings.service";
import { PlatformReportingError } from "@/server/platform/platform-reporting.service";

export default async function CompanyProfilePage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  try {
    const profile = await getCompanyProfile(actor);
    return <PageContainer><PageHeader title="Company profile" description="Manage company identity, support contacts, and invoice details." /><CompanyProfileForm initial={profile} /></PageContainer>;
  } catch (error) {
    if (error instanceof PlatformReportingError && error.status === 403) return <AccessDeniedState />;
    throw error;
  }
}
