import { z } from "zod";

export const updateCheckRequestSchema = z.object({
  androidPackage: z.string().trim().min(3).max(255),
  currentVersionCode: z.coerce.number().int().positive(),
}).strict();

export interface PublishedAndroidRelease {
  versionName: string;
  versionCode: number;
  minimumSupportedVersionCode: number;
  policy: "OPTIONAL" | "REQUIRED" | "BLOCKED";
  releaseNotes: string[];
  downloadUrl: string;
  sizeBytes: bigint | number;
  sha256: string;
}

export function buildAndroidUpdateResponse(currentVersionCode: number, release: PublishedAndroidRelease) {
  const updateAvailable = release.versionCode > currentVersionCode;
  const belowMinimum = currentVersionCode < release.minimumSupportedVersionCode;
  return {
    updateAvailable,
    currentVersionCode,
    latestVersion: release.versionName,
    latestVersionCode: release.versionCode,
    minimumSupportedVersionCode: release.minimumSupportedVersionCode,
    updateRequired: updateAvailable && (belowMinimum || release.policy === "REQUIRED"),
    updateBlocked: release.policy === "BLOCKED",
    releaseNotes: release.releaseNotes,
    downloadUrl: release.downloadUrl,
    sizeBytes: Number(release.sizeBytes),
    checksum: release.sha256,
    updatePolicy: release.policy,
  };
}
