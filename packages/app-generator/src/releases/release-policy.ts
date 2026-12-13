import { createHash } from "node:crypto";
import { z } from "zod";

export const applicationPlatformSchema = z.enum(["ANDROID", "IPHONE_PWA"]);
export const applicationReleaseStatusSchema = z.enum([
  "DRAFT", "BUILD_REQUIRED", "VALIDATING", "PENDING_APPROVAL", "APPROVED",
  "SCHEDULED", "PUBLISHED", "SUPERSEDED", "WITHDRAWN", "FAILED",
]);

export const releaseVerificationResultSchema = z.object({
  key: z.string().min(1).max(80),
  passed: z.boolean(),
  checkedAt: z.iso.datetime(),
  detail: z.string().max(500).optional(),
}).strict();

export type ReleaseVerificationResult = z.infer<typeof releaseVerificationResultSchema>;

export const ANDROID_RELEASE_CHECKS = [
  "school_ownership", "build_completed", "artifact_exists", "signature_valid",
  "signing_identity_matches", "package_identifier_matches", "version_code_valid",
  "api_environment_valid", "checksum_matches", "tests_passed",
  "distribution_requirements_reviewed",
] as const;

export const IPHONE_PWA_RELEASE_CHECKS = [
  "school_identity", "branding_approved", "origin_and_scope_valid", "https_valid",
  "manifest_and_icons_valid", "authentication_valid", "service_worker_valid",
  "permissions_valid", "browser_compatibility_reviewed",
] as const;

export function evaluateReleaseVerification(
  platform: z.infer<typeof applicationPlatformSchema>,
  results: readonly ReleaseVerificationResult[],
): { passed: boolean; missing: string[]; failed: string[]; verificationHash: string } {
  const required = platform === "ANDROID" ? ANDROID_RELEASE_CHECKS : IPHONE_PWA_RELEASE_CHECKS;
  const latest = new Map(results.map((result) => [result.key, result]));
  const missing = required.filter((key) => !latest.has(key));
  const duplicateKeys = results.filter((item, index) => results.findIndex(candidate => candidate.key === item.key) !== index);
  const failed = [...new Set([...required.filter((key) => latest.get(key)?.passed === false), ...duplicateKeys.map(item => item.key)])];
  const canonical = [...results]
    .map((result) => releaseVerificationResultSchema.parse(result))
    .sort((a, b) => a.key.localeCompare(b.key));
  return {
    passed: missing.length === 0 && failed.length === 0,
    missing: [...missing],
    failed: [...failed],
    verificationHash: createHash("sha256").update(JSON.stringify(canonical)).digest("hex"),
  };
}

const transitions: Record<z.infer<typeof applicationReleaseStatusSchema>, readonly string[]> = {
  DRAFT: ["BUILD_REQUIRED", "VALIDATING", "WITHDRAWN"],
  BUILD_REQUIRED: ["VALIDATING", "FAILED", "WITHDRAWN"],
  VALIDATING: ["PENDING_APPROVAL", "FAILED", "WITHDRAWN"],
  PENDING_APPROVAL: ["APPROVED", "FAILED", "WITHDRAWN"],
  APPROVED: ["SCHEDULED", "PUBLISHED", "WITHDRAWN"],
  SCHEDULED: ["PUBLISHED", "WITHDRAWN", "FAILED"],
  PUBLISHED: ["SUPERSEDED", "WITHDRAWN"],
  SUPERSEDED: ["PUBLISHED", "WITHDRAWN"],
  WITHDRAWN: ["APPROVED"],
  FAILED: ["VALIDATING", "WITHDRAWN"],
};

export function canTransitionRelease(from: string, to: string): boolean {
  const parsedFrom = applicationReleaseStatusSchema.safeParse(from);
  const parsedTo = applicationReleaseStatusSchema.safeParse(to);
  return parsedFrom.success && parsedTo.success && transitions[parsedFrom.data].includes(parsedTo.data);
}

export const createReleaseSchema = z.object({
  platform: applicationPlatformSchema,
  versionName: z.string().max(32).regex(/^\d+\.\d+\.\d+$/),
  versionCode: z.number().int().positive().max(2_100_000_000).nullable().optional(),
  androidBuildId: z.uuid().nullable().optional(),
  pwaAssetVersion: z.number().int().positive().nullable().optional(),
  releaseNotes: z.array(z.string().trim().min(1).max(300)).max(30).default([]),
}).strict().superRefine((value, context) => {
  if (value.platform === "ANDROID" && (!value.androidBuildId || !value.versionCode)) {
    context.addIssue({ code: "custom", message: "Android releases require a build and numeric version code." });
  }
  if ((value.platform === "ANDROID" && value.pwaAssetVersion) || (value.platform === "IPHONE_PWA" && (value.androidBuildId || value.versionCode))) {
    context.addIssue({ code: "custom", message: "Release metadata must match the selected platform." });
  }
  if (value.platform === "IPHONE_PWA" && !value.pwaAssetVersion) {
    context.addIssue({ code: "custom", message: "iPhone PWA releases require an asset version." });
  }
});

export const releaseDecisionSchema = z.object({
  expectedLockVersion: z.number().int().nonnegative(),
  note: z.string().trim().max(500).optional(),
}).strict();

export const releaseValidationSchema = z.object({
  results: z.array(releaseVerificationResultSchema).max(30),
  expectedLockVersion: z.number().int().nonnegative(),
}).strict();

export const releaseScheduleSchema = releaseDecisionSchema.extend({
  scheduledAt: z.iso.datetime(),
}).strict();
