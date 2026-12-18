import Constants from "expo-constants";
import type { MobileReleaseChannel } from "@arclivo/api-client";
import {
  assertValidOriginUrl,
  mapAppEnvironmentToChannel,
  readPublicEnvironment,
  type MobileAppEnvironment,
} from "./environment";

export interface MobilePublicEnvironment {
  apiBaseUrl: string;
  portalBaseUrl: string;
  distributionOrigin: string | null;
  appName: string;
  appEnv: MobileAppEnvironment;
  channel: MobileReleaseChannel;
  appVersion: string;
  easProjectId: string | null;
  schoolId: string | null;
  schoolCode: string | null;
  schoolName: string | null;
  shortName: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  backgroundColor: string | null;
  brandedApp: boolean;
  isConfigured: boolean;
  configError: string | null;
}

type ExtraConfig = {
  appEnv?: string;
  apiBaseUrl?: string;
  portalBaseUrl?: string;
  schoolId?: string | null;
  schoolCode?: string | null;
  schoolName?: string | null;
  shortName?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  backgroundColor?: string | null;
  brandedApp?: boolean;
  eas?: { projectId?: string };
};

function normalizeHex(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return /^#[0-9A-Fa-f]{6}$/.test(trimmed) ? trimmed : null;
}

function readExtraConfig(): ExtraConfig {
  return (Constants.expoConfig?.extra as ExtraConfig | undefined) ?? {};
}

function resolveAppEnvironment(extra: ExtraConfig): MobileAppEnvironment {
  const raw =
    process.env.EXPO_PUBLIC_APP_ENV?.trim() ??
    extra.appEnv?.trim() ??
    (process.env.NODE_ENV === "test" ? "test" : "development");

  if (
    raw === "development" ||
    raw === "test" ||
    raw === "staging" ||
    raw === "preview" ||
    raw === "production"
  ) {
    return raw;
  }
  return "development";
}

export function getMobilePublicEnvironment(): MobilePublicEnvironment {
  const extra = readExtraConfig();
  const appEnv = resolveAppEnvironment(extra);
  const rawChannel = process.env.EXPO_PUBLIC_APP_CHANNEL?.trim();
  const channel: MobileReleaseChannel =
    rawChannel === "production" || rawChannel === "preview" || rawChannel === "development"
      ? rawChannel
      : mapAppEnvironmentToChannel(appEnv);

  const rawApiBaseUrl =
    process.env.EXPO_PUBLIC_API_BASE_URL?.trim() || extra.apiBaseUrl?.trim();
  const rawPortalBaseUrl =
    process.env.EXPO_PUBLIC_PORTAL_BASE_URL?.trim() || extra.portalBaseUrl?.trim();
  const rawAppName =
    process.env.EXPO_PUBLIC_APP_NAME?.trim() ||
    Constants.expoConfig?.name?.trim() ||
    "Arclivo School Cloud";

  let apiBaseUrl = "";
  let portalBaseUrl = "";
  let isConfigured = false;
  let configError: string | null = null;

  try {
    // Allow isolated Vitest tests that focus on branding/theme without API env stubs.
    const candidateApiUrl =
      rawApiBaseUrl ||
      (process.env.NODE_ENV === "test" ? "http://127.0.0.1:3000" : undefined);

    const validated = readPublicEnvironment({
      EXPO_PUBLIC_API_BASE_URL: candidateApiUrl,
      EXPO_PUBLIC_PORTAL_BASE_URL: rawPortalBaseUrl,
      EXPO_PUBLIC_APP_NAME: rawAppName,
      EXPO_PUBLIC_APP_ENV: appEnv,
    });
    apiBaseUrl = validated.apiBaseUrl;
    portalBaseUrl =
      validated.portalBaseUrl ??
      (appEnv === "development" || appEnv === "test"
        ? validated.apiBaseUrl
        : "https://portal.school.arclivolabs.com");
    isConfigured = Boolean(rawApiBaseUrl || process.env.NODE_ENV === "test");
  } catch (err) {
    configError =
      err instanceof Error
        ? err.message
        : "Mobile API configuration is missing or invalid.";
    isConfigured = false;
  }

  let distributionOrigin: string | null = null;
  const rawDistOrigin = process.env.EXPO_PUBLIC_SCHOOL_DISTRIBUTION_ORIGIN?.trim();
  if (rawDistOrigin) {
    try {
      distributionOrigin = assertValidOriginUrl(
        rawDistOrigin,
        appEnv,
        "School App Distribution",
      );
    } catch {
      distributionOrigin = null;
    }
  }

  const schoolId =
    (process.env.EXPO_PUBLIC_SCHOOL_ID ?? extra.schoolId)?.trim() || null;

  return {
    apiBaseUrl,
    portalBaseUrl,
    distributionOrigin,
    appName: rawAppName,
    appEnv,
    channel,
    appVersion: Constants.expoConfig?.version ?? "1.0.0",
    easProjectId:
      (process.env.EXPO_PUBLIC_EAS_PROJECT_ID ?? extra.eas?.projectId)?.trim() ||
      null,
    schoolId,
    schoolCode:
      (process.env.EXPO_PUBLIC_SCHOOL_CODE ?? extra.schoolCode)?.trim() || null,
    schoolName:
      (process.env.EXPO_PUBLIC_SCHOOL_NAME ?? extra.schoolName)?.trim() || null,
    shortName:
      (process.env.EXPO_PUBLIC_APP_SHORT_NAME ?? extra.shortName)?.trim() || null,
    primaryColor: normalizeHex(
      process.env.EXPO_PUBLIC_PRIMARY_COLOR ?? extra.primaryColor,
    ),
    secondaryColor: normalizeHex(
      process.env.EXPO_PUBLIC_SECONDARY_COLOR ?? extra.secondaryColor,
    ),
    backgroundColor: normalizeHex(
      process.env.EXPO_PUBLIC_BACKGROUND_COLOR ?? extra.backgroundColor,
    ),
    brandedApp: Boolean(schoolId) || Boolean(extra.brandedApp),
    isConfigured,
    configError,
  };
}

export function assertMobileApiConfigured(): MobilePublicEnvironment {
  const env = getMobilePublicEnvironment();
  if (!env.isConfigured || !env.apiBaseUrl) {
    throw new Error(
      env.configError ??
        "Mobile API configuration is missing. Configure EXPO_PUBLIC_API_BASE_URL and restart Expo.",
    );
  }
  return env;
}
