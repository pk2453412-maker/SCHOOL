import Constants from "expo-constants";
import type { MobileReleaseChannel } from "@arclivo/api-client";

export interface MobilePublicEnvironment {
  apiBaseUrl: string;
  portalBaseUrl: string;
  appName: string;
  appEnv: MobileReleaseChannel;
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
}

function normalizeHex(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return /^#[0-9A-Fa-f]{6}$/.test(trimmed) ? trimmed : null;
}

function normalizeUrl(raw: string | undefined, fallback: string, allowHttpInDev: boolean): string {
  const candidate = (raw ?? "").trim() || fallback;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "https:") {
      return candidate.replace(/\/+$/, "");
    }
    if (allowHttpInDev && parsed.protocol === "http:") {
      return candidate.replace(/\/+$/, "");
    }
  } catch {
    // Fall back to safe HTTPS default below.
  }
  return fallback;
}

export function getMobilePublicEnvironment(): MobilePublicEnvironment {
  const rawEnv = process.env.EXPO_PUBLIC_APP_ENV ?? String(Constants.expoConfig?.extra?.appEnv ?? "development");
  const appEnv: MobileReleaseChannel =
    rawEnv === "production" || rawEnv === "preview" || rawEnv === "development"
      ? rawEnv
      : "development";

  const rawChannel = process.env.EXPO_PUBLIC_APP_CHANNEL ?? appEnv;
  const channel: MobileReleaseChannel =
    rawChannel === "production" || rawChannel === "preview" || rawChannel === "development"
      ? rawChannel
      : appEnv;

  const allowHttp = appEnv === "development";

  return {
    apiBaseUrl: normalizeUrl(
      process.env.EXPO_PUBLIC_API_BASE_URL,
      "https://api.school.arclivolabs.com",
      allowHttp,
    ),
    portalBaseUrl: normalizeUrl(
      process.env.EXPO_PUBLIC_PORTAL_BASE_URL,
      "https://portal.school.arclivolabs.com",
      allowHttp,
    ),
    appName: (process.env.EXPO_PUBLIC_APP_NAME ?? "Arclivo School Cloud").trim() || "Arclivo School Cloud",
    appEnv,
    channel,
    appVersion: Constants.expoConfig?.version ?? "1.0.0",
    easProjectId:
      (process.env.EXPO_PUBLIC_EAS_PROJECT_ID ??
        (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId) ||
      null,
    schoolId:
      (process.env.EXPO_PUBLIC_SCHOOL_ID ??
        (Constants.expoConfig?.extra as { schoolId?: string | null } | undefined)?.schoolId) ||
      null,
    schoolCode:
      (process.env.EXPO_PUBLIC_SCHOOL_CODE ??
        (Constants.expoConfig?.extra as { schoolCode?: string | null } | undefined)?.schoolCode) ||
      null,
    schoolName:
      (process.env.EXPO_PUBLIC_SCHOOL_NAME ??
        (Constants.expoConfig?.extra as { schoolName?: string | null } | undefined)?.schoolName) ||
      null,
    shortName:
      (process.env.EXPO_PUBLIC_APP_SHORT_NAME ??
        (Constants.expoConfig?.extra as { shortName?: string | null } | undefined)?.shortName) ||
      null,
    primaryColor: normalizeHex(
      process.env.EXPO_PUBLIC_PRIMARY_COLOR ??
        (Constants.expoConfig?.extra as { primaryColor?: string | null } | undefined)?.primaryColor,
    ),
    secondaryColor: normalizeHex(
      process.env.EXPO_PUBLIC_SECONDARY_COLOR ??
        (Constants.expoConfig?.extra as { secondaryColor?: string | null } | undefined)?.secondaryColor,
    ),
    backgroundColor: normalizeHex(
      process.env.EXPO_PUBLIC_BACKGROUND_COLOR ??
        (Constants.expoConfig?.extra as { backgroundColor?: string | null } | undefined)?.backgroundColor,
    ),
    brandedApp:
      Boolean(process.env.EXPO_PUBLIC_SCHOOL_ID) ||
      Boolean((Constants.expoConfig?.extra as { brandedApp?: boolean } | undefined)?.brandedApp),
  };
}
