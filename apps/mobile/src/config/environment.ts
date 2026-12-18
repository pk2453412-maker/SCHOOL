import { z } from "zod";
import type { MobileReleaseChannel } from "@arclivo/api-client";

export type MobileAppEnvironment =
  | "development"
  | "test"
  | "staging"
  | "preview"
  | "production";

const FORBIDDEN_PUBLIC_ENV_KEYS = [
  "DATABASE_URL",
  "AUTH_RESOLVER_DATABASE_URL",
  "PLATFORM_ADMIN_DATABASE_URL",
  "AUTH_SECRET",
  "JWT_SECRET",
  "SESSION_SECRET",
  "PRIVATE_KEY",
  "API_SECRET",
  "SIGNING_KEYSTORE_PASSWORD",
] as const;

const publicEnvironmentSchema = z.object({
  apiBaseUrl: z.string().trim().url(),
  portalBaseUrl: z.string().trim().url().optional(),
  appName: z.string().trim().min(1).default("Arclivo School Cloud"),
  appEnvironment: z
    .enum(["development", "test", "staging", "preview", "production"])
    .default("development"),
});

export type PublicEnvironment = z.infer<typeof publicEnvironmentSchema>;

export function isPrivateIpv4(hostname: string): boolean {
  const parts = hostname.split(".").map(Number);
  if (
    parts.length !== 4 ||
    parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
  ) {
    return false;
  }
  return (
    parts[0] === 10 ||
    (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
    (parts[0] === 192 && parts[1] === 168)
  );
}

export function isLoopbackOrPrivateHost(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  return (
    normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized === "::1" ||
    isPrivateIpv4(normalized)
  );
}

export function assertValidOriginUrl(
  rawUrl: string,
  appEnvironment: MobileAppEnvironment,
  label = "Mobile API",
): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error(`${label} configuration URL is invalid.`);
  }

  const localHost = isLoopbackOrPrivateHost(parsed.hostname);
  const allowsHttpLocal =
    appEnvironment === "development" || appEnvironment === "test";

  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error(
      `${label} URL must be a clean origin without credentials, query parameters, or fragments.`,
    );
  }

  if (parsed.protocol !== "https:") {
    if (!(parsed.protocol === "http:" && allowsHttpLocal && localHost)) {
      throw new Error(
        `${label} configuration must use a secure HTTPS origin (HTTP is restricted to local development hosts).`,
      );
    }
  }

  if (!allowsHttpLocal && localHost) {
    throw new Error(
      `${label} configuration in ${appEnvironment} cannot target a localhost or private LAN address.`,
    );
  }

  return `${parsed.protocol}//${parsed.host}`;
}

export function mapAppEnvironmentToChannel(
  appEnvironment: MobileAppEnvironment,
): MobileReleaseChannel {
  switch (appEnvironment) {
    case "production":
      return "production";
    case "staging":
    case "preview":
      return "preview";
    case "development":
    case "test":
    default:
      return "development";
  }
}

export function readPublicEnvironment(
  values: Record<string, string | undefined>,
): PublicEnvironment {
  for (const forbiddenKey of FORBIDDEN_PUBLIC_ENV_KEYS) {
    const leaked =
      values[forbiddenKey] ?? values[`EXPO_PUBLIC_${forbiddenKey}`];
    if (typeof leaked === "string" && leaked.trim().length > 0) {
      throw new Error(
        `Private credential key "${forbiddenKey}" must never be passed into mobile public environment config.`,
      );
    }
  }

  const rawEnv = values.EXPO_PUBLIC_APP_ENV?.trim();
  const parsed = publicEnvironmentSchema.safeParse({
    apiBaseUrl: values.EXPO_PUBLIC_API_BASE_URL,
    portalBaseUrl: values.EXPO_PUBLIC_PORTAL_BASE_URL?.trim() || undefined,
    appName: values.EXPO_PUBLIC_APP_NAME?.trim() || undefined,
    appEnvironment: rawEnv || undefined,
  });

  if (!parsed.success) {
    throw new Error(
      "Mobile API configuration is missing or invalid. Set EXPO_PUBLIC_API_BASE_URL (for example http://<LAN-IP>:3000 on a physical Android device or http://10.0.2.2:3000 in an emulator).",
    );
  }

  const normalizedApiBaseUrl = assertValidOriginUrl(
    parsed.data.apiBaseUrl,
    parsed.data.appEnvironment,
    "Mobile API",
  );
  const normalizedPortalBaseUrl = parsed.data.portalBaseUrl
    ? assertValidOriginUrl(
        parsed.data.portalBaseUrl,
        parsed.data.appEnvironment,
        "Mobile Portal",
      )
    : undefined;

  return {
    apiBaseUrl: normalizedApiBaseUrl,
    portalBaseUrl: normalizedPortalBaseUrl,
    appName: parsed.data.appName,
    appEnvironment: parsed.data.appEnvironment,
  };
}

export function getPublicEnvironment(): PublicEnvironment {
  return readPublicEnvironment({
    EXPO_PUBLIC_API_BASE_URL: process.env.EXPO_PUBLIC_API_BASE_URL,
    EXPO_PUBLIC_PORTAL_BASE_URL: process.env.EXPO_PUBLIC_PORTAL_BASE_URL,
    EXPO_PUBLIC_APP_NAME: process.env.EXPO_PUBLIC_APP_NAME,
    EXPO_PUBLIC_APP_ENV: process.env.EXPO_PUBLIC_APP_ENV,
  });
}
