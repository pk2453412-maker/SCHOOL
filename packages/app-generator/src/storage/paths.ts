import path from "node:path";

const UUID_REGEX = /^[a-f0-9-]{36}$/i;

export function assertSafeUuid(value: string, label: string): string {
  const clean = value.trim();
  if (!UUID_REGEX.test(clean)) {
    throw new Error(`Invalid ${label} identifier.`);
  }
  return clean;
}

export function resolveUnderRoot(rootDir: string, ...segments: string[]): string {
  const resolvedRoot = path.resolve(rootDir);
  const candidate = path.resolve(resolvedRoot, ...segments);
  const rel = path.relative(resolvedRoot, candidate);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error("Resolved storage path escapes the allowed workspace root.");
  }
  return candidate;
}

export function getWhiteLabelStorageRoots() {
  const storageBase = path.resolve(
    process.env.STORAGE_ROOT ?? path.resolve(process.cwd(), "storage"),
  );
  return {
    storageBase,
    appAssetsRoot: path.resolve(process.env.MOBILE_ASSET_ROOT ?? path.join(storageBase, "app-assets")),
    appBuildsRoot: path.resolve(process.env.MOBILE_BUILD_ROOT ?? path.join(storageBase, "app-builds")),
    appArtifactsRoot: path.resolve(process.env.MOBILE_ARTIFACT_ROOT ?? path.join(storageBase, "app-artifacts")),
    temporaryBuildsRoot: path.resolve(process.env.MOBILE_TEMP_BUILD_ROOT ?? path.join(storageBase, "temporary-builds")),
    signingRoot: path.resolve(
      process.env.SIGNING_KEYSTORE_ROOT ?? path.resolve(process.cwd(), "infrastructure", "mobile-build", "signing", "keys"),
    ),
  };
}

export function getSchoolAssetDirectory(schoolId: string, applicationId: string): string {
  const safeSchool = assertSafeUuid(schoolId, "schoolId");
  const safeApp = assertSafeUuid(applicationId, "applicationId");
  return resolveUnderRoot(getWhiteLabelStorageRoots().appAssetsRoot, safeSchool, safeApp);
}

export function getSchoolAndroidArtifactDirectory(schoolId: string, buildId: string): string {
  const safeSchool = assertSafeUuid(schoolId, "schoolId");
  const safeBuild = assertSafeUuid(buildId, "buildId");
  return resolveUnderRoot(getWhiteLabelStorageRoots().appArtifactsRoot, safeSchool, "android", safeBuild);
}

export function getTemporaryBuildWorkspace(buildId: string): string {
  const safeBuild = assertSafeUuid(buildId, "buildId");
  return resolveUnderRoot(getWhiteLabelStorageRoots().temporaryBuildsRoot, safeBuild);
}

export function buildRelativeAssetKey(schoolId: string, applicationId: string, fileName: string): string {
  const safeSchool = assertSafeUuid(schoolId, "schoolId");
  const safeApp = assertSafeUuid(applicationId, "applicationId");
  const cleanName = path.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, "-");
  if (!cleanName || cleanName.startsWith(".")) {
    throw new Error("Invalid asset file name.");
  }
  return `app-assets/${safeSchool}/${safeApp}/${cleanName}`;
}
