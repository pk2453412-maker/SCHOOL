import "server-only";
export { openVerifiedApk } from "@arclivo/app-generator/apk-integrity";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { resolvePublicDomain } from "@/server/public-domain.service";
import { loadPublishedWebsite } from "@/server/public-website.service";

export interface PublicSchoolApplication {
  schoolId: string;
  applicationId: string;
  schoolName: string;
  schoolSlug: string;
  applicationName: string;
  description: string | null;
  logoUrl: string | null;
  logoAssetId: string | null;
  theme: { background?: string; text?: string; primary?: string } | null;
  features: string[];
  supportEmail: string | null;
  supportPhone: string | null;
  privacyPolicyUrl: string | null;
  termsUrl: string | null;
  poweredByEnabled: boolean;
  androidReleaseId: string | null;
  androidVersion: string | null;
  androidSizeBytes: bigint | null;
  androidPublishedAt?: Date | string | null;
  androidReleaseNotes?: string[] | null;
  iphoneReleaseId: string | null;
  iphoneVersion: string | null;
  iphonePublishedAt?: Date | string | null;
  iphoneReleaseNotes?: string[] | null;
  pwaStartUrl: string | null;
}

export async function resolveDistributionDomain(hostname: string) {
  const domain = await resolvePublicDomain(hostname);
  if (!domain || domain.isDemoFixture || !domain.websitePublished || domain.schoolStatus === "SUSPENDED") return null;
  return withTenantTransaction(getPrismaClient(), { schoolId: domain.schoolId }, async (tx) => {
    const activeDomain = await tx.domain.findFirst({
      where: {
        normalizedHostname: domain.hostname, schoolId: domain.schoolId, isActive: true,
        lifecycleStatus: "ACTIVE", routingStatus: "ACTIVE", verificationStatus: "VERIFIED",
        certificateStatus: { in: ["ACTIVE", "ISSUED", "RENEWING", "EXPIRING"] },
        school: { status: { in: ["ACTIVE", "TRIAL"] } },
      },
      select: { id: true },
    });
    return activeDomain ? domain : null;
  });
}

export async function resolvePublicSchoolApplication(hostname: string): Promise<PublicSchoolApplication | null> {
  const domain = await resolveDistributionDomain(hostname);
  if (!domain) return null;
  const rows = await withTenantTransaction(getPrismaClient(), { schoolId: domain.schoolId }, (tx) => tx.$queryRaw<Array<Omit<PublicSchoolApplication, "theme" | "logoUrl" | "logoAssetId">>>`
    SELECT
      s.id AS "schoolId", sa.id AS "applicationId", s.name AS "schoolName", s.slug AS "schoolSlug",
      sa.application_name AS "applicationName", sa.description,
      sab.support_email AS "supportEmail", sab.support_phone AS "supportPhone",
      ARRAY(SELECT DISTINCT feature FROM jsonb_array_elements_text(COALESCE(
        ar.immutable_snapshot#>'{configuration,features}', ir.immutable_snapshot#>'{configuration,features}', '[]'::jsonb)) feature) AS features,
      adc.privacy_policy_url AS "privacyPolicyUrl", adc.terms_url AS "termsUrl",
      COALESCE(adc.powered_by_enabled, TRUE) AS "poweredByEnabled",
      CASE WHEN aba.id IS NOT NULL THEN ar.id END AS "androidReleaseId",
      CASE WHEN aba.id IS NOT NULL THEN ar.version_name END AS "androidVersion", aba.file_size_bytes AS "androidSizeBytes",
      CASE WHEN aba.id IS NOT NULL THEN ar.published_at END AS "androidPublishedAt",
      CASE WHEN aba.id IS NOT NULL THEN ar.release_notes END AS "androidReleaseNotes",
      ir.id AS "iphoneReleaseId", ir.version_name AS "iphoneVersion",
      ir.published_at AS "iphonePublishedAt", ir.release_notes AS "iphoneReleaseNotes",
      ir.immutable_snapshot->>'pwaStartUrl' AS "pwaStartUrl"
    FROM schools s
    JOIN school_applications sa ON sa.school_id = s.id
    LEFT JOIN application_distribution_configurations adc ON adc.application_id = sa.id AND adc.school_id = s.id
    LEFT JOIN school_application_brandings sab ON sab.application_id = sa.id AND sab.school_id = s.id
    LEFT JOIN school_application_releases ar ON ar.id = adc.active_android_release_id
      AND ar.school_id = s.id AND ar.application_id = sa.id AND ar.platform = 'ANDROID' AND ar.status = 'PUBLISHED'
    LEFT JOIN android_builds ab ON ab.id=ar.android_build_id AND ab.school_id=s.id AND ab.application_id=sa.id
      AND ab.status='COMPLETED' AND ab.signature_verified
    LEFT JOIN application_identifiers ai ON ai.application_id=sa.id AND ai.school_id=s.id
    LEFT JOIN android_signing_key_references ak ON ak.application_id=sa.id AND ak.school_id=s.id
    LEFT JOIN android_build_artifacts aba ON aba.id = ar.android_artifact_id AND aba.school_id = s.id AND aba.released = TRUE
      AND aba.build_id=ab.id AND aba.android_package=ai.android_package AND aba.certificate_fingerprint=ak.certificate_fingerprint
    LEFT JOIN school_application_releases ir ON ir.id = adc.active_iphone_release_id
      AND ir.school_id = s.id AND ir.application_id = sa.id AND ir.platform = 'IPHONE_PWA' AND ir.status = 'PUBLISHED'
    WHERE s.id = ${domain.schoolId}::uuid AND COALESCE(adc.public_downloads_enabled, TRUE)
      AND sa.status NOT IN ('SUSPENDED', 'ARCHIVED')
    LIMIT 1
  `);
  const row = rows[0];
  if (!row) return null;
  const { snapshot } = await loadPublishedWebsite(domain.schoolId, domain.schoolName, domain.hostname);
  const logoId = snapshot?.school?.logoAssetId;
  const logo = logoId ? snapshot?.media?.[logoId] : undefined;
  const toSafeUrl = (value: string | null | undefined) => {
    if (!value) return null;
    try {
      const url = new URL(value, "https://" + domain.hostname);
      return url.protocol === "https:" && !url.username && !url.password ? url.toString() : null;
    } catch {
      return null;
    }
  };
  return { ...row,
    logoUrl: logo?.approvedForPublic ? toSafeUrl(logo.url) : null,
    logoAssetId: logo?.approvedForPublic ? logo.assetId : null,
    theme: snapshot?.theme.colors ?? null,
    supportEmail: row.supportEmail ?? snapshot?.school?.email ?? null,
    supportPhone: row.supportPhone ?? snapshot?.school?.phone ?? null,
    privacyPolicyUrl: toSafeUrl(row.privacyPolicyUrl ?? snapshot?.footer.config.privacyPolicyHref),
    termsUrl: toSafeUrl(row.termsUrl),
  };
}

export interface PublishedApk {
  schoolId: string;
  applicationId: string;
  applicationName: string;
  releaseId: string;
  versionName: string;
  versionCode: number;
  relativePath: string;
  fileSizeBytes: bigint;
  sha256: string;
}

export async function resolvePublishedApk(hostname: string): Promise<PublishedApk | null> {
  const domain = await resolveDistributionDomain(hostname);
  if (!domain) return null;
  const rows = await withTenantTransaction(getPrismaClient(), { schoolId: domain.schoolId }, (tx) => tx.$queryRaw<PublishedApk[]>`
    SELECT s.id AS "schoolId", sa.id AS "applicationId", sa.application_name AS "applicationName",
      r.id AS "releaseId", r.version_name AS "versionName", r.version_code AS "versionCode",
      a.relative_path AS "relativePath", a.file_size_bytes AS "fileSizeBytes", a.sha256
    FROM application_distribution_configurations d
    JOIN school_applications sa ON sa.id = d.application_id AND sa.school_id = d.school_id
    JOIN schools s ON s.id = sa.school_id
    JOIN school_application_releases r ON r.id = d.active_android_release_id
      AND r.application_id = sa.id AND r.school_id = s.id AND r.platform = 'ANDROID' AND r.status = 'PUBLISHED'
    JOIN android_builds b ON b.id = r.android_build_id AND b.school_id = s.id
      AND b.status = 'COMPLETED' AND b.signature_verified = TRUE
    JOIN android_build_artifacts a ON a.id = r.android_artifact_id AND a.build_id = b.id
      AND a.school_id = s.id AND a.released = TRUE
    JOIN application_identifiers i ON i.application_id = sa.id AND i.school_id = s.id
      AND i.android_package = a.android_package
    JOIN android_signing_key_references k ON k.application_id = sa.id AND k.school_id = s.id
      AND k.certificate_fingerprint = a.certificate_fingerprint
    WHERE s.id = ${domain.schoolId}::uuid AND d.public_downloads_enabled = TRUE
      AND sa.status NOT IN ('SUSPENDED', 'ARCHIVED')
    LIMIT 1
  `);
  return rows[0] ?? null;
}


export async function recordPublicAppEvent(input: {
  schoolId: string; applicationId: string; releaseId?: string | null;
  eventType: string; platform?: "ANDROID" | "IPHONE_PWA"; outcome?: string;
}): Promise<void> {
  await withTenantTransaction(getPrismaClient(), { schoolId: input.schoolId }, (tx) => tx.$executeRaw`
    INSERT INTO application_download_events
      (id, school_id, application_id, release_id, event_type, platform, outcome, occurred_at, metadata)
    VALUES
      (gen_random_uuid(), ${input.schoolId}::uuid, ${input.applicationId}::uuid,
       ${input.releaseId ?? null}::uuid, ${input.eventType}::"ApplicationDownloadEventType",
       ${input.platform ?? null}::"ApplicationPlatform", ${input.outcome ?? null}, now(), '{}'::jsonb)
  `);
}
