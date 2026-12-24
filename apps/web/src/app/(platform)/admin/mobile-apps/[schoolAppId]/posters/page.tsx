import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { SchoolAppPrintMaterialsPanel } from "@/features/mobile-admin/SchoolAppPrintMaterialsPanel";
import { SchoolAppSubNav } from "@/features/mobile-admin/SchoolAppSubNav";
import { getSchoolMobileAppDetail } from "@/server/white-label/mobile-apps.service";

export const dynamic = "force-dynamic";

export default async function SchoolApplicationPrintMaterialsPage({
  params,
}: {
  params: Promise<{ schoolAppId: string }>;
}) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;
  const { schoolAppId } = await params;
  const application = await getSchoolMobileAppDetail(actor, schoolAppId);
  return <PageContainer className="space-y-5">
    <PageHeader title="QR & installation posters" description={`${application.school.name} · school-specific public download materials`} />
    <SchoolAppSubNav schoolAppId={schoolAppId} />
    <SchoolAppPrintMaterialsPanel applicationId={schoolAppId} />
  </PageContainer>;
}
