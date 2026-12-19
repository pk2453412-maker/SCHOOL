import { describe, expect, it, vi, afterEach } from "vitest";
import { readPublicEnvironment } from "./environment";
import { getMobilePublicEnvironment } from "./public-env";

describe("mobile environment validation", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("accepts development LAN and emulator origins, enforces HTTPS outside development/test, and blocks secrets", () => {
    expect(
      readPublicEnvironment({
        EXPO_PUBLIC_API_BASE_URL: "https://school.example.com/",
        EXPO_PUBLIC_APP_NAME: "Arclivo",
        EXPO_PUBLIC_APP_ENV: "production",
      }),
    ).toEqual({
      apiBaseUrl: "https://school.example.com",
      portalBaseUrl: undefined,
      appName: "Arclivo",
      appEnvironment: "production",
    });

    expect(
      readPublicEnvironment({
        EXPO_PUBLIC_API_BASE_URL: "http://10.0.2.2:3000",
        EXPO_PUBLIC_APP_ENV: "development",
      }).apiBaseUrl,
    ).toBe("http://10.0.2.2:3000");

    expect(
      readPublicEnvironment({
        EXPO_PUBLIC_API_BASE_URL: "http://192.168.31.21:3000",
        EXPO_PUBLIC_APP_ENV: "development",
      }).apiBaseUrl,
    ).toBe("http://192.168.31.21:3000");

    expect(() =>
      readPublicEnvironment({
        EXPO_PUBLIC_API_BASE_URL: "http://192.168.31.21:3000",
        EXPO_PUBLIC_APP_ENV: "production",
      }),
    ).toThrow(/HTTPS/i);

    expect(() =>
      readPublicEnvironment({
        EXPO_PUBLIC_API_BASE_URL: "https://192.168.31.21:3000",
        EXPO_PUBLIC_APP_ENV: "staging",
      }),
    ).toThrow(/localhost or private LAN/i);

    expect(() =>
      readPublicEnvironment({
        EXPO_PUBLIC_API_BASE_URL: "http://school.example.com",
        EXPO_PUBLIC_APP_ENV: "development",
      }),
    ).toThrow(/HTTPS/i);

    expect(() =>
      readPublicEnvironment({
        EXPO_PUBLIC_API_BASE_URL: "http://127.0.0.1:3000",
        EXPO_PUBLIC_APP_ENV: "development",
        EXPO_PUBLIC_DATABASE_URL: "postgresql://secret",
      }),
    ).toThrow(/must never be passed/i);
  });

  it("derives local portal URL from apiBaseUrl in development when omitted and surfaces invalid staging config", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("EXPO_PUBLIC_APP_ENV", "development");
    vi.stubEnv("EXPO_PUBLIC_API_BASE_URL", "http://192.168.31.21:3000");
    vi.stubEnv("EXPO_PUBLIC_PORTAL_BASE_URL", "");
    const devEnv = getMobilePublicEnvironment();
    expect(devEnv.isConfigured).toBe(true);
    expect(devEnv.portalBaseUrl).toBe("http://192.168.31.21:3000");
    expect(devEnv.configError).toBeNull();

    vi.stubEnv("EXPO_PUBLIC_APP_ENV", "staging");
    vi.stubEnv("EXPO_PUBLIC_API_BASE_URL", "http://192.168.31.21:3000");
    const badStaging = getMobilePublicEnvironment();
    expect(badStaging.isConfigured).toBe(false);
    expect(badStaging.configError).toMatch(/HTTPS/i);
  });

  it("ignores non-string empty objects serialized by expo-constants into extra config", async () => {
    const Constants = (await import("expo-constants")).default;
    const prev = Constants.expoConfig;
    (Constants as { expoConfig: unknown }).expoConfig = {
      name: "Sunrise Public School",
      version: "1.0.0",
      extra: {
        appEnv: "development",
        schoolId: {},
        schoolCode: {},
        schoolName: {},
        shortName: {},
        primaryColor: {},
      },
    };
    try {
      const env = getMobilePublicEnvironment();
      expect(env.schoolId).toBeNull();
      expect(env.schoolCode).toBeNull();
      expect(env.schoolName).toBeNull();
      expect(env.shortName).toBeNull();
      expect(env.primaryColor).toBeNull();
      expect(env.brandedApp).toBe(false);
    } finally {
      (Constants as { expoConfig: unknown }).expoConfig = prev;
    }
  });
});
