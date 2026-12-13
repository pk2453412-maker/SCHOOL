import type { SchoolAppConfig } from "../configuration/school-app-config";

export function generateExpoConfigEnvironment(config: SchoolAppConfig): Record<string, string | number> {
  return {
    EXPO_PUBLIC_APP_NAME: config.appName,
    EXPO_PUBLIC_APP_SHORT_NAME: config.shortName,
    EXPO_PUBLIC_APP_SLUG: `arclivo-${config.schoolId}`,
    EXPO_PUBLIC_ANDROID_PACKAGE: config.androidPackage,
    EXPO_PUBLIC_APP_VERSION: config.version,
    EXPO_PUBLIC_APP_VERSION_CODE: config.versionCode,
    EXPO_PUBLIC_PRIMARY_COLOR: config.primaryColor,
    EXPO_PUBLIC_API_BASE_URL: config.apiBaseUrl,
    EXPO_PUBLIC_SCHOOL_ID: config.schoolId,
    ...(config.schoolCode ? { EXPO_PUBLIC_SCHOOL_CODE: config.schoolCode } : {}),
    ...(config.schoolName ? { EXPO_PUBLIC_SCHOOL_NAME: config.schoolName } : {}),
  };
}
