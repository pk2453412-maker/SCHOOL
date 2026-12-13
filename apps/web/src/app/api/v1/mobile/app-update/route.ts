import { type NextRequest } from "next/server";
import { buildAndroidUpdateResponse, updateCheckRequestSchema } from "@arclivo/app-generator";
import { getPrismaClient } from "@arclivo/database/client";
import { errorResponse, successResponse } from "@/server/api-response";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { recordPublicAppEvent, resolveDistributionDomain } from "@/server/mobile-app-distribution.service";

interface UpdateRow {
  schoolId: string; applicationId: string; releaseId: string; versionName: string; versionCode: number;
  releaseNotes: string[]; sizeBytes: bigint; sha256: string; minimumVersionCode: number | null;
  policy: "OPTIONAL" | "REQUIRED" | "BLOCKED" | null;
}

export async function GET(request: NextRequest) {
  const parsed = updateCheckRequestSchema.safeParse({
    androidPackage: request.nextUrl.searchParams.get("androidPackage"),
    currentVersionCode: request.nextUrl.searchParams.get("currentVersionCode"),
  });
  if (!parsed.success) return errorResponse("INVALID_UPDATE_CHECK", "A valid package and numeric version code are required.", 400);
  const hostname = request.headers.get("x-arclivo-public-hostname");
  const domain = hostname ? await resolveDistributionDomain(hostname) : null;
  if (!domain) return errorResponse("UPDATE_UNAVAILABLE", "School domain is unavailable.", 404);
  const rows = await withTenantTransaction(getPrismaClient(), { schoolId: domain.schoolId }, (tx) => tx.$queryRaw<UpdateRow[]>`
    SELECT r.school_id AS "schoolId", r.application_id AS "applicationId", r.id AS "releaseId",
      r.version_name AS "versionName", r.version_code AS "versionCode", r.release_notes AS "releaseNotes",
      a.file_size_bytes AS "sizeBytes", a.sha256,
      p.minimum_supported_version_code AS "minimumVersionCode", p.policy
    FROM application_identifiers i
    JOIN school_applications app ON app.id=i.application_id AND app.school_id=i.school_id AND app.status NOT IN ('SUSPENDED','ARCHIVED')
    JOIN application_distribution_configurations dc ON dc.application_id = i.application_id AND dc.school_id = i.school_id
    JOIN school_application_releases r ON r.id = dc.active_android_release_id AND r.application_id = i.application_id
      AND r.school_id = i.school_id AND r.platform = 'ANDROID' AND r.status = 'PUBLISHED'
    JOIN android_build_artifacts a ON a.id = r.android_artifact_id AND a.school_id = i.school_id AND a.released = TRUE
    LEFT JOIN application_version_policies p ON p.application_id = i.application_id AND p.school_id = i.school_id AND p.platform = 'ANDROID'
    WHERE i.android_package = ${parsed.data.androidPackage} AND i.school_id = ${domain.schoolId}::uuid
      AND dc.public_downloads_enabled = TRUE
    LIMIT 1
  `);
  const release = rows[0];
  if (!release) return errorResponse("UPDATE_UNAVAILABLE", "No published update channel exists for this application.", 404);
  const origin = `https://${domain.hostname}`;
  void recordPublicAppEvent({ schoolId: release.schoolId, applicationId: release.applicationId, releaseId: release.releaseId, eventType: "UPDATE_CHECK", platform: "ANDROID" }).catch(() => undefined);
  const response = successResponse(buildAndroidUpdateResponse(parsed.data.currentVersionCode, {
    versionName: release.versionName,
    versionCode: release.versionCode,
    minimumSupportedVersionCode: release.minimumVersionCode ?? 1,
    policy: release.policy ?? "OPTIONAL",
    releaseNotes: Array.isArray(release.releaseNotes) ? release.releaseNotes : [],
    downloadUrl: `${origin}/download-app`,
    sizeBytes: release.sizeBytes,
    sha256: release.sha256,
  }));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
