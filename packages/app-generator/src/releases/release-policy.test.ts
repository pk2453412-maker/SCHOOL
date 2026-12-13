import { describe, expect, it } from "vitest";
import { ANDROID_RELEASE_CHECKS, canTransitionRelease, evaluateReleaseVerification } from "./release-policy";
import { buildAndroidUpdateResponse } from "../updates/update-policy";
import { detectInstallationDevice } from "../installation/device-detection";
import { generatePwaManifest } from "../pwa/manifest";
import { randomUUID } from "node:crypto";

describe("release policy", () => {
  it("never treats missing verification as passed", () => {
    const result = evaluateReleaseVerification("ANDROID", []);
    expect(result.passed).toBe(false);
    expect(result.missing).toEqual(ANDROID_RELEASE_CHECKS);
  });

  it("requires every Android check", () => {
    const checkedAt = new Date().toISOString();
    const result = evaluateReleaseVerification("ANDROID", ANDROID_RELEASE_CHECKS.map((key) => ({ key, passed: true, checkedAt })));
    expect(result.passed).toBe(true);
    expect(result.verificationHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("enforces approval before publication", () => {
    expect(canTransitionRelease("PENDING_APPROVAL", "PUBLISHED")).toBe(false);
    expect(canTransitionRelease("APPROVED", "PUBLISHED")).toBe(true);
  });
});

describe("updates and device guidance", () => {
  it("uses numeric Android version codes", () => {
    const result = buildAndroidUpdateResponse(9, {
      versionName: "1.0.0", versionCode: 10, minimumSupportedVersionCode: 8,
      policy: "OPTIONAL", releaseNotes: [], downloadUrl: "https://school.example/download-app",
      sizeBytes: 42n, sha256: "a".repeat(64),
    });
    expect(result.updateAvailable).toBe(true);
    expect(result.updateRequired).toBe(false);
  });

  it("generates independent school PWA identities and an in-scope launch route", () => {
    const schools = ["sunrise", "oxford", "hillside"].map((slug, index) => generatePwaManifest({
      schoolId: randomUUID(), applicationId: randomUUID(), appName: slug + " test school", shortName: slug,
      androidPackage: "com.arclivolabs.school." + slug,
      version: "1.0.0", versionCode: 1, primaryColor: ["#AA1100", "#0022AA", "#117722"][index]!,
      secondaryColor: "#111111", backgroundColor: "#FFFFFF", apiBaseUrl: "https://api.example.test", startUrl: "/app/" + slug + "/", features: [],
    }, "/app/" + slug + "/", slug));
    expect(new Set(schools.map(school => school.id)).size).toBe(3);
    for (const school of schools) {
      expect(school.start_url).toBe(school.scope + "launch");
      expect(school.icons.every(icon => icon.src.startsWith(school.scope))).toBe(true);
    }
  });

  it("detects devices only for guidance", () => {
    expect(detectInstallationDevice("Mozilla/5.0 (Linux; Android 14)")).toBe("android");
    expect(detectInstallationDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe("iphone");
  });
});
