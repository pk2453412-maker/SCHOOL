import type { SchoolAppConfig } from "../configuration/school-app-config";

export const ANDROID_PACKAGE_PREFIX = "com.arclivolabs.school.";
export const ANDROID_PACKAGE_REGEX = /^com\.arclivolabs\.school\.[a-z][a-z0-9]{1,50}$/;

export function normalizeSchoolSlugForAndroid(schoolSlug: string): string {
  const cleaned = schoolSlug.replace(/[^a-z0-9]/gi, "").toLowerCase();
  if (!cleaned) return "school";
  return /^[0-9]/.test(cleaned) ? `s${cleaned}` : cleaned.slice(0, 50);
}

export function generateAndroidPackageId(schoolSlug: string): string {
  return `${ANDROID_PACKAGE_PREFIX}${normalizeSchoolSlugForAndroid(schoolSlug)}`;
}

export function isReservedAndroidPackage(candidate: string): boolean {
  return ANDROID_PACKAGE_REGEX.test(candidate.trim());
}

export function generateExpoConfigEnvironment(config: SchoolAppConfig): Record<string, string | number> {
  return {
    EXPO_PUBLIC_APP_NAME: config.appName,
    EXPO_PUBLIC_APP_SHORT_NAME: config.shortName,
    EXPO_PUBLIC_APP_SLUG: `arclivo-${config.schoolId}`,
    EXPO_PUBLIC_ANDROID_PACKAGE: config.androidPackage,
    EXPO_PUBLIC_APP_VERSION: config.version,
    EXPO_PUBLIC_APP_VERSION_CODE: config.versionCode,
    EXPO_PUBLIC_PRIMARY_COLOR: config.primaryColor,
    EXPO_PUBLIC_SECONDARY_COLOR: config.secondaryColor,
    EXPO_PUBLIC_BACKGROUND_COLOR: config.backgroundColor,
    EXPO_PUBLIC_API_BASE_URL: config.apiBaseUrl,
    EXPO_PUBLIC_SCHOOL_ID: config.schoolId,
    EXPO_PUBLIC_BRANDED_APP: "true",
    ...(config.schoolCode ? { EXPO_PUBLIC_SCHOOL_CODE: config.schoolCode } : {}),
    ...(config.schoolName ? { EXPO_PUBLIC_SCHOOL_NAME: config.schoolName } : {}),
  };
}
