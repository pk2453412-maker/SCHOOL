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
  splashBackgroundColor: string | null;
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
  splashBackgroundColor?: string | null;
  brandedApp?: boolean;
  eas?: { projectId?: string };
};

function safeTrim(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeHex(raw: unknown): string | null {
  const trimmed = safeTrim(raw);
  if (!trimmed) return null;
  return /^#[0-9A-Fa-f]{6}$/.test(trimmed) ? trimmed : null;
}

function readExtraConfig(): ExtraConfig {
  return (Constants.expoConfig?.extra as ExtraConfig | undefined) ?? {};
}

function resolveAppEnvironment(extra: ExtraConfig): MobileAppEnvironment {
  const raw =
    safeTrim(process.env.EXPO_PUBLIC_APP_ENV) ??
    safeTrim(extra.appEnv) ??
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
  const rawChannel = safeTrim(process.env.EXPO_PUBLIC_APP_CHANNEL);
  const channel: MobileReleaseChannel =
    rawChannel === "production" || rawChannel === "preview" || rawChannel === "development"
      ? rawChannel
      : mapAppEnvironmentToChannel(appEnv);

  const rawApiBaseUrl =
    safeTrim(process.env.EXPO_PUBLIC_API_BASE_URL) ?? safeTrim(extra.apiBaseUrl) ?? undefined;
  const rawPortalBaseUrl =
    safeTrim(process.env.EXPO_PUBLIC_PORTAL_BASE_URL) ?? safeTrim(extra.portalBaseUrl) ?? undefined;
  const rawAppName =
    safeTrim(process.env.EXPO_PUBLIC_APP_NAME) ??
    safeTrim(Constants.expoConfig?.name) ??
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
  const rawDistOrigin = safeTrim(process.env.EXPO_PUBLIC_SCHOOL_DISTRIBUTION_ORIGIN);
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
    safeTrim(process.env.EXPO_PUBLIC_SCHOOL_ID) ?? safeTrim(extra.schoolId);

  return {
    apiBaseUrl,
    portalBaseUrl,
    distributionOrigin,
    appName: rawAppName,
    appEnv,
    channel,
    appVersion: safeTrim(Constants.expoConfig?.version) ?? "1.0.0",
    easProjectId:
      safeTrim(process.env.EXPO_PUBLIC_EAS_PROJECT_ID) ?? safeTrim(extra.eas?.projectId),
    schoolId,
    schoolCode:
      safeTrim(process.env.EXPO_PUBLIC_SCHOOL_CODE) ?? safeTrim(extra.schoolCode),
    schoolName:
      safeTrim(process.env.EXPO_PUBLIC_SCHOOL_NAME) ?? safeTrim(extra.schoolName),
    shortName:
      safeTrim(process.env.EXPO_PUBLIC_APP_SHORT_NAME) ?? safeTrim(extra.shortName),
    primaryColor: normalizeHex(
      safeTrim(process.env.EXPO_PUBLIC_PRIMARY_COLOR) ?? extra.primaryColor,
    ),
    secondaryColor: normalizeHex(
      safeTrim(process.env.EXPO_PUBLIC_SECONDARY_COLOR) ?? extra.secondaryColor,
    ),
    backgroundColor: normalizeHex(
      safeTrim(process.env.EXPO_PUBLIC_BACKGROUND_COLOR) ?? extra.backgroundColor,
    ),
    splashBackgroundColor: normalizeHex(
      safeTrim(process.env.EXPO_PUBLIC_SPLASH_BACKGROUND_COLOR) ?? extra.splashBackgroundColor,
    ),
    brandedApp: Boolean(schoolId) || extra.brandedApp === true,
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
