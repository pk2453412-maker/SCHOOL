import { createHash } from "node:crypto";
import { type NextRequest } from "next/server";
import { z } from "zod";
import { evaluateReleaseVerification, releaseValidationSchema, type ReleaseVerificationResult } from "@arclivo/app-generator";
import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { openVerifiedApk } from "@/server/mobile-app-distribution.service";

interface ReleaseFacts {
  id: string; schoolId: string; applicationId: string; platform: "ANDROID" | "IPHONE_PWA";
  status: string; lockVersion: number; versionCode: number | null; buildStatus: string | null;
  signatureVerified: boolean | null; artifactId: string | null; artifactPackage: string | null;
  expectedPackage: string | null; artifactFingerprint: string | null; expectedFingerprint: string | null;
  apiBaseUrl: string | null; artifactPath: string | null; sizeBytes: bigint | null; sha256: string | null;
  pwaStartUrl: string | null; manifestJson: unknown;
}

export async function POST(request: NextRequest, context: { params: Promise<{ releaseId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { releaseId } = await context.params;
  if (!z.uuid().safeParse(releaseId).success) return errorResponse("INVALID_RELEASE", "Invalid release ID.", 400);
  try {
    const input = releaseValidationSchema.parse(await request.json());
    const result = await withPlatformTransaction(getPrismaClient(), {
      userId: actor.userId, platformMembershipId: actor.platformMembershipId!,
    }, async (tx) => {
      const decision = await authorizePlatformPermissionInTransaction(tx, { actor, permission: "platform.mobile.manage_releases" });
      if (!decision.allowed) throw Object.assign(new Error("Denied."), { status: 403 });
      const rows = await tx.$queryRaw<ReleaseFacts[]>`
        SELECT r.id, r.school_id AS "schoolId", r.application_id AS "applicationId", r.platform, r.status,
          r.lock_version AS "lockVersion", r.version_code AS "versionCode", b.status AS "buildStatus",
          b.signature_verified AS "signatureVerified", a.id AS "artifactId", a.android_package AS "artifactPackage",
          i.android_package AS "expectedPackage", a.certificate_fingerprint AS "artifactFingerprint",
          k.certificate_fingerprint AS "expectedFingerprint", r.immutable_snapshot#>>'{configuration,apiBaseUrl}' AS "apiBaseUrl",
          a.relative_path AS "artifactPath", a.file_size_bytes AS "sizeBytes", a.sha256,
          r.immutable_snapshot->>'pwaStartUrl' AS "pwaStartUrl", r.immutable_snapshot->'pwaManifest' AS "manifestJson"
        FROM school_application_releases r
        JOIN school_application_configurations c ON c.application_id = r.application_id AND c.school_id = r.school_id
        LEFT JOIN android_builds b ON b.id = r.android_build_id AND b.school_id = r.school_id AND b.application_id = r.application_id
        LEFT JOIN android_build_artifacts a ON a.id = r.android_artifact_id AND a.school_id = r.school_id AND a.build_id = b.id
        LEFT JOIN application_identifiers i ON i.application_id = r.application_id AND i.school_id = r.school_id
        LEFT JOIN android_signing_key_references k ON k.application_id = r.application_id AND k.school_id = r.school_id
        WHERE r.id = ${releaseId}::uuid LIMIT 1
      `;
      const facts = rows[0];
      if (!facts) throw Object.assign(new Error("Release not found."), { status: 404 });
      if (facts.lockVersion !== input.expectedLockVersion) throw Object.assign(new Error("Release changed; reload before validating."), { status: 409 });
      if (!["VALIDATING", "FAILED"].includes(facts.status)) throw Object.assign(new Error("Release is not validatable in its current state."), { status: 409 });
      const now = new Date().toISOString();
      const supplied = new Map(input.results.filter((item) => item.detail?.trim()).map((item) => [
        item.key, { ...item, checkedAt: now },
      ]));
      let checksumMatches = false;
      if (facts.artifactPath && facts.sizeBytes && facts.sha256) {
        const verified = await openVerifiedApk({
          relativePath: facts.artifactPath, fileSizeBytes: facts.sizeBytes, sha256: facts.sha256, schoolId: facts.schoolId,
        }).catch(() => null);
        if (verified) {
          await verified.handle.close();
          checksumMatches = true;
        }
      }
      const approvedApi = process.env.EXPO_PUBLIC_API_BASE_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL;
      const manifest = facts.manifestJson as { id?: string; scope?: string; start_url?: string } | null;
      const validPwaScope = Boolean(facts.pwaStartUrl && manifest?.scope && manifest.start_url && manifest.id === manifest.scope &&
        manifest.scope + "launch" === manifest.start_url && /^\/app\/[a-z0-9-]+\/$/.test(manifest.scope) &&
        new URL(facts.pwaStartUrl).pathname === manifest.start_url);
      const serverResults: ReleaseVerificationResult[] = facts.platform === "ANDROID" ? [
        { key: "school_ownership", passed: Boolean(facts.buildStatus && facts.artifactId), checkedAt: now },
        { key: "build_completed", passed: facts.buildStatus === "COMPLETED", checkedAt: now, detail: facts.buildStatus ?? "Missing build" },
        { key: "artifact_exists", passed: checksumMatches, checkedAt: now },
        { key: "checksum_matches", passed: checksumMatches, checkedAt: now },
        { key: "signature_valid", passed: facts.signatureVerified === true, checkedAt: now },
        { key: "signing_identity_matches", passed: Boolean(facts.artifactFingerprint && facts.artifactFingerprint === facts.expectedFingerprint), checkedAt: now },
        { key: "package_identifier_matches", passed: Boolean(facts.artifactPackage && facts.artifactPackage === facts.expectedPackage), checkedAt: now },
        { key: "version_code_valid", passed: Boolean(facts.versionCode && facts.versionCode > 0), checkedAt: now },
        { key: "api_environment_valid", passed: Boolean(approvedApi?.startsWith("https://") && facts.apiBaseUrl === approvedApi), checkedAt: now },
      ] : [
        { key: "school_identity", passed: true, checkedAt: now },
        { key: "origin_and_scope_valid", passed: validPwaScope, checkedAt: now },
      ];
      for (const item of serverResults) supplied.set(item.key, item);
      const results = [...supplied.values()];
      const evaluation = evaluateReleaseVerification(facts.platform, results);
      const nextStatus = evaluation.passed ? "PENDING_APPROVAL" : "FAILED";
      const updated = await tx.$executeRaw`
        UPDATE school_application_releases SET status = ${nextStatus}::"ApplicationReleaseStatus",
          verification_results = ${JSON.stringify(results)}::jsonb, verification_passed = ${evaluation.passed},
          lock_version = lock_version + 1, updated_at = now()
        WHERE id = ${facts.id}::uuid AND lock_version = ${facts.lockVersion}
      `;
      if (updated !== 1) throw Object.assign(new Error("Concurrent release update detected."), { status: 409 });
      await tx.$executeRaw`
        INSERT INTO application_release_history
          (id, school_id, application_id, release_id, from_status, to_status, actor_user_id, reason, created_at)
        VALUES (gen_random_uuid(), ${facts.schoolId}::uuid, ${facts.applicationId}::uuid, ${facts.id}::uuid,
          ${facts.status}::"ApplicationReleaseStatus", ${nextStatus}::"ApplicationReleaseStatus", ${actor.userId}::uuid,
          ${evaluation.passed ? "All required checks passed." : `Missing: ${evaluation.missing.join(", ")}; failed: ${evaluation.failed.join(", ")}`}, now())
      `;
      return { status: nextStatus, ...evaluation, lockVersion: facts.lockVersion + 1,
        evidenceDigest: createHash("sha256").update(JSON.stringify(results)).digest("hex") };
    });
    return successResponse(result);
  } catch (error) {
    const status = error instanceof Error && "status" in error ? Number((error as Error & { status?: number }).status) : 400;
    return errorResponse("RELEASE_VALIDATION_FAILED", [403, 404, 409].includes(status) ? (error as Error).message : "Validation failed.", status);
  }
}
