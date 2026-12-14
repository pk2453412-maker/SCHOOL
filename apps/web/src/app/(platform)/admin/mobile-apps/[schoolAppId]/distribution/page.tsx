import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { z } from "zod";
import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizeMobileAppPermission } from "@/server/white-label/mobile-apps.service";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { SchoolAppSubNav } from "@/features/mobile-admin/SchoolAppSubNav";
import { DistributionSettingsForm, type DistributionSettings } from "@/features/mobile-app-management/DistributionSettingsForm";

export const dynamic = "force-dynamic";

export default async function DistributionSettingsPage({ params }: { params: Promise<{ schoolAppId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  const { schoolAppId } = await params;
  if (!actor?.platformMembershipId || !z.uuid().safeParse(schoolAppId).success) return <AccessDeniedState />;
  const rows = await withPlatformTransaction(getPrismaClient(), { userId: actor.userId, platformMembershipId: actor.platformMembershipId }, async tx => {
    if (!(await authorizeMobileAppPermission(tx, actor, "platform.mobile_apps.manage_distribution")).allowed) return [];
    return tx.$queryRaw<Array<DistributionSettings & { name: string }>>`
      SELECT a.application_name AS name, coalesce(d.public_downloads_enabled,true) AS "publicDownloadsEnabled",
        coalesce(d.powered_by_enabled,true) AS "poweredByEnabled", d.privacy_policy_url AS "privacyPolicyUrl", d.terms_url AS "termsUrl",
        coalesce(p.minimum_supported_version_code,1) AS "minimumSupportedVersionCode", coalesce(p.policy='REQUIRED',false) AS "requireLatest"
      FROM school_applications a LEFT JOIN application_distribution_configurations d ON d.application_id=a.id AND d.school_id=a.school_id
      LEFT JOIN application_version_policies p ON p.application_id=a.id AND p.school_id=a.school_id AND p.platform='ANDROID'
      WHERE a.id=${schoolAppId}::uuid
    `;
  });
  if (!rows[0]) return <AccessDeniedState />;
  return <PageContainer className="space-y-5">
    <PageHeader title={rows[0].name} description="Control school distribution and Android update policy." />
    <SchoolAppSubNav schoolAppId={schoolAppId} />
    <DistributionSettingsForm applicationId={schoolAppId} settings={rows[0]} />
  </PageContainer>;
}
