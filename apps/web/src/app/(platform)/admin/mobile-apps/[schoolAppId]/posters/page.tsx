import { notFound } from "next/navigation";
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
  let application;
  try {
    application = await getSchoolMobileAppDetail(actor, schoolAppId);
  } catch (error) {
    if (error && typeof error === "object" && "status" in error) {
      const status = (error as { status: number }).status;
      if (status === 403) return <PageContainer><AccessDeniedState /></PageContainer>;
      if (status === 404) notFound();
    }
    throw error;
  }
  return <PageContainer className="space-y-5">
    <PageHeader title="QR & installation posters" description={`${application.school.name} · school-specific public download materials`} />
    <SchoolAppSubNav schoolAppId={schoolAppId} />
    <SchoolAppPrintMaterialsPanel applicationId={schoolAppId} />
  </PageContainer>;
}
