import "server-only";
import type { Prisma } from "../generated/client/client";

interface Artifact {
  relativePath: string;
  fileSizeBytes: bigint;
  sha256: string;
  schoolId: string;
}

export async function activateApprovedSchoolAppRelease(
  tx: Prisma.TransactionClient,
  input: { releaseId: string; expectedLockVersion: number; actorUserId: string; scheduled?: boolean; restorePwa?: boolean; note?: string },
  verifyArtifact: (artifact: Artifact) => Promise<boolean>,
) {
  const { releaseId } = input;
  await tx.$queryRaw`
    SELECT app.id FROM school_applications app
    JOIN school_application_releases candidate ON candidate.application_id = app.id AND candidate.school_id = app.school_id
    WHERE candidate.id = ${releaseId}::uuid FOR UPDATE OF app
  `;
  const rows = await tx.$queryRaw<Array<{ id: string; schoolId: string; applicationId: string; platform: "ANDROID" | "IPHONE_PWA"; status: string; lockVersion: number; verificationPassed: boolean; artifactId: string | null; versionCode: number | null; scheduledAt: Date | null; scheduledByUserId: string | null }>>`
    SELECT id, school_id AS "schoolId", application_id AS "applicationId", platform, status,
      lock_version AS "lockVersion", verification_passed AS "verificationPassed", android_artifact_id AS "artifactId", version_code AS "versionCode",
      scheduled_at AS "scheduledAt", scheduled_by_user_id AS "scheduledByUserId"
    FROM school_application_releases WHERE id = ${releaseId}::uuid FOR UPDATE
  `;
  const release = rows[0];
  if (!release) throw Object.assign(new Error("Release not found."), { status: 404 });
  if (release.lockVersion !== input.expectedLockVersion) throw Object.assign(new Error("Release changed; reload before publishing."), { status: 409 });
  const normalPublish = input.scheduled ? release.status === "SCHEDULED" && release.scheduledByUserId === input.actorUserId &&
    release.scheduledAt !== null && release.scheduledAt.getTime() <= Date.now() : release.status === "APPROVED";
  const statusAllowed = input.restorePwa ? release.platform === "IPHONE_PWA" && release.status === "SUPERSEDED" && Boolean(input.note?.trim()) : normalPublish;
  if (!statusAllowed || !release.verificationPassed) {
    throw Object.assign(new Error("Only approved, verified releases can be published."), { status: 409 });
  }
  if (release.platform === "ANDROID") {
    const [artifact] = await tx.$queryRaw<Array<{ relativePath: string; fileSizeBytes: bigint; sha256: string; schoolId: string }>>`
      SELECT a.relative_path AS "relativePath", a.file_size_bytes AS "fileSizeBytes", a.sha256, a.school_id AS "schoolId"
      FROM android_build_artifacts a
      JOIN android_builds b ON b.id = a.build_id AND b.school_id = a.school_id
        AND b.application_id = ${release.applicationId}::uuid AND b.status = 'COMPLETED' AND b.signature_verified
      JOIN android_signing_key_references k ON k.application_id = b.application_id AND k.school_id = b.school_id
        AND k.certificate_fingerprint = a.certificate_fingerprint
      WHERE a.id = ${release.artifactId}::uuid AND a.school_id = ${release.schoolId}::uuid AND a.version_code = ${release.versionCode}
    `;
    if (!artifact || !(await verifyArtifact(artifact))) {
      throw Object.assign(new Error("Approved APK failed its publication integrity check."), { status: 409 });
    }
    const [history] = await tx.$queryRaw<Array<{ highest: number | null }>>`
      SELECT max(version_code) AS highest FROM school_application_releases
      WHERE application_id = ${release.applicationId}::uuid AND platform = 'ANDROID' AND published_at IS NOT NULL
    `;
    if (!release.versionCode || release.versionCode <= (history?.highest ?? 0)) {
      throw Object.assign(new Error("An Android release must exceed every previously published version code."), { status: 409 });
    }
  } else {
    await tx.$queryRaw`SELECT set_config('app.current_school_id', ${release.schoolId}, true)`;
    const [verifiedOrigin] = await tx.$queryRaw<Array<{ enabled: boolean }>>`
      SELECT TRUE AS enabled FROM school_application_releases r
      JOIN domains d ON d.school_id=r.school_id AND d.is_active AND d.lifecycle_status='ACTIVE'
        AND d.routing_status='ACTIVE' AND d.verification_status='VERIFIED'
        AND d.certificate_status IN ('ACTIVE','ISSUED','RENEWING','EXPIRING')
      JOIN schools s ON s.id = r.school_id AND s.status IN ('ACTIVE', 'TRIAL')
      WHERE r.id=${release.id}::uuid AND split_part(r.immutable_snapshot->>'pwaStartUrl', '/', 3)=d.normalized_hostname
    `;
    if (!verifiedOrigin) throw Object.assign(new Error("The approved PWA origin is no longer verified."), { status: 409 });
  }
  await tx.$executeRaw`
    WITH superseded AS (
      UPDATE school_application_releases SET status = 'SUPERSEDED', lock_version = lock_version + 1, updated_at = now()
      WHERE application_id = ${release.applicationId}::uuid AND school_id = ${release.schoolId}::uuid
        AND platform = ${release.platform}::"ApplicationPlatform" AND status = 'PUBLISHED' AND id <> ${release.id}::uuid
      RETURNING id, school_id, application_id
    )
    INSERT INTO application_release_history (id, school_id, application_id, release_id, from_status, to_status, actor_user_id)
    SELECT gen_random_uuid(), school_id, application_id, id, 'PUBLISHED', 'SUPERSEDED', ${input.actorUserId}::uuid FROM superseded
  `;
  await tx.$executeRaw`
    INSERT INTO application_distribution_configurations
      (id, school_id, application_id, active_android_release_id, active_iphone_release_id,
       public_downloads_enabled, powered_by_enabled, retention_days, revision, created_at, updated_at)
    VALUES (gen_random_uuid(), ${release.schoolId}::uuid, ${release.applicationId}::uuid,
      CASE WHEN ${release.platform}::"ApplicationPlatform" = 'ANDROID' THEN ${release.id}::uuid ELSE NULL END,
      CASE WHEN ${release.platform}::"ApplicationPlatform" = 'IPHONE_PWA' THEN ${release.id}::uuid ELSE NULL END,
      TRUE, TRUE, 365, 1, now(), now())
    ON CONFLICT (application_id) DO UPDATE SET
      active_android_release_id = CASE WHEN ${release.platform}::"ApplicationPlatform" = 'ANDROID'
        THEN ${release.id}::uuid ELSE application_distribution_configurations.active_android_release_id END,
      active_iphone_release_id = CASE WHEN ${release.platform}::"ApplicationPlatform" = 'IPHONE_PWA'
        THEN ${release.id}::uuid ELSE application_distribution_configurations.active_iphone_release_id END,
      revision = application_distribution_configurations.revision + 1, updated_at = now()
  `;
  if (release.platform === "ANDROID" && release.artifactId) {
    await tx.$executeRaw`UPDATE android_build_artifacts SET released = TRUE
      WHERE id = ${release.artifactId}::uuid AND school_id = ${release.schoolId}::uuid`;
  }
  await tx.$executeRaw`UPDATE school_application_releases SET status = 'PUBLISHED', published_at = now(),
    published_by_user_id = ${input.actorUserId}::uuid, lock_version = lock_version + 1, updated_at = now()
    WHERE id = ${release.id}::uuid`;
  await tx.$executeRaw`INSERT INTO application_release_history
    (id, school_id, application_id, release_id, from_status, to_status, actor_user_id, reason, created_at)
    VALUES (gen_random_uuid(), ${release.schoolId}::uuid, ${release.applicationId}::uuid, ${release.id}::uuid,
      ${release.status}::"ApplicationReleaseStatus", 'PUBLISHED', ${input.actorUserId}::uuid, ${input.note ?? null}, now())`;
  return { id: release.id, platform: release.platform, status: "PUBLISHED", lockVersion: release.lockVersion + 1 };
}
