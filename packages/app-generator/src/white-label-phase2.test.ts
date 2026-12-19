import { describe, expect, it } from "vitest";
import {
  buildAndroidUpdateResponse,
  buildNonSensitiveUpdateNotice,
  buildSafeInstallationUrl,
  canTransitionRelease,
  classifyUpdateImpact,
  evaluateReleaseVerification,
  summarizeDistributionTelemetry,
  versionUpdatePolicySchema,
} from "./index";
import { getPermissionDefinition } from "../../permissions/src/registry/permission-registry";
import { defaultRoleTemplates } from "../../permissions/src/registry/role-registry";

describe("White-label Phase 2 Distribution, Releases, Updates, QR & RBAC", () => {
  it("registers all 12 Section 30 granular permissions with proper platform/school separation", () => {
    const platformKeys = [
      "platform.mobile_apps.manage_releases",
      "platform.mobile_apps.approve_release",
      "platform.mobile_apps.publish_release",
      "platform.mobile_apps.withdraw_release",
      "platform.mobile_apps.manage_distribution",
      "platform.mobile_apps.bulk_update",
      "platform.mobile_apps.analytics.view",
    ];
    const schoolKeys = [
      "school.mobile_app.view",
      "school.mobile_app.download_qr",
      "school.mobile_app.download_poster",
      "school.mobile_app.analytics.view",
      "school.mobile_app.request_update",
    ];

    for (const key of platformKeys) {
      const def = getPermissionDefinition(key);
      expect(def?.status).toBe("IMPLEMENTED");
      expect(def?.contexts).toEqual(["PLATFORM"]);
    }
    for (const key of schoolKeys) {
      const def = getPermissionDefinition(key);
      expect(def?.status).toBe("IMPLEMENTED");
      expect(def?.contexts).toEqual(["SCHOOL"]);
    }

    const superAdmin = defaultRoleTemplates.find((r) => r.key === "SUPER_ADMIN");
    const schoolAdmin = defaultRoleTemplates.find((r) => r.key === "SCHOOL_ADMIN");
    const teacher = defaultRoleTemplates.find((r) => r.key === "TEACHER");
    const student = defaultRoleTemplates.find((r) => r.key === "STUDENT");
    const parent = defaultRoleTemplates.find((r) => r.key === "PARENT");

    for (const key of platformKeys) {
      expect(superAdmin?.permissions.some((p) => p.permissionKey === key)).toBe(true);
      expect(schoolAdmin?.permissions.some((p) => p.permissionKey === key)).toBe(false);
    }
    for (const key of schoolKeys) {
      expect(schoolAdmin?.permissions.some((p) => p.permissionKey === key)).toBe(true);
      expect(teacher?.permissions.some((p) => p.permissionKey === key)).toBe(false);
      expect(student?.permissions.some((p) => p.permissionKey === key)).toBe(false);
      expect(parent?.permissions.some((p) => p.permissionKey === key)).toBe(false);
    }
  });

  it("classifies runtime, PWA, and Android native update scopes accurately", () => {
    const runtime = classifyUpdateImpact(["announcements", "module_toggle"]);
    expect(runtime.scope).toBe("RUNTIME_UPDATE");
    expect(runtime.requiresAndroidRebuild).toBe(false);
    expect(runtime.requiresPwaRefresh).toBe(false);

    const pwa = classifyUpdateImpact(["web_portal_ui", "pwa_static_assets"]);
    expect(pwa.scope).toBe("PWA_UPDATE");
    expect(pwa.requiresPwaRefresh).toBe(true);
    expect(pwa.requiresAndroidRebuild).toBe(false);

    const native = classifyUpdateImpact(["module_toggle", "app_icon"]);
    expect(native.scope).toBe("ANDROID_NATIVE_UPDATE");
    expect(native.requiresAndroidRebuild).toBe(true);
  });

  it("enforces safe HTTPS installation QR URLs across 3 schools and blocks insecure HTTP/credentials", () => {
    const origins = [
      "https://sunrise.school.arclivolabs.com",
      "https://oxford.school.arclivolabs.com",
      "https://greenvalley.school.arclivolabs.com",
    ];
    for (const origin of origins) {
      expect(buildSafeInstallationUrl(origin, "general")).toBe(`${origin}/download-app`);
      expect(buildSafeInstallationUrl(origin, "android")).toBe(`${origin}/download-app/android`);
      expect(buildSafeInstallationUrl(origin, "iphone")).toBe(`${origin}/download-app/iphone`);
    }
    expect(() => buildSafeInstallationUrl("http://sunrise.example", "general")).toThrow(/HTTPS/);
    expect(() => buildSafeInstallationUrl("https://user:pass@sunrise.example", "general")).toThrow(/Credentials/);
  });

  it("evaluates numeric Android version policies, release state guards, and non-fabricated telemetry", () => {
    const parsedPolicy = versionUpdatePolicySchema.parse({
      platform: "ANDROID",
      minimumSupportedVersionCode: 4,
      policy: "REQUIRED",
    });
    expect(parsedPolicy.policy).toBe("REQUIRED");

    const forced = buildAndroidUpdateResponse(3, {
      versionName: "2.0.0",
      versionCode: 5,
      minimumSupportedVersionCode: 4,
      policy: "OPTIONAL",
      releaseNotes: ["Security session hardening"],
      downloadUrl: "https://sunrise.school.arclivolabs.com/download-app",
      sizeBytes: 25_000_000n,
      sha256: "b".repeat(64),
    });
    expect(forced.updateAvailable).toBe(true);
    expect(forced.updateRequired).toBe(true);

    const notice = buildNonSensitiveUpdateNotice({
      applicationName: "Sunrise Public School",
      latestVersion: "2.0.0",
      required: true,
    });
    expect(notice.titleEn).toContain("Sunrise Public School");
    expect(notice.titleHi.length).toBeGreaterThan(0);

    expect(canTransitionRelease("FAILED", "PUBLISHED")).toBe(false);
    expect(canTransitionRelease("DRAFT", "APPROVED")).toBe(false);
    expect(evaluateReleaseVerification("IPHONE_PWA", []).passed).toBe(false);

    const summary = summarizeDistributionTelemetry([
      { event: "ANDROID_DOWNLOAD_REQUESTED", count: 14 },
      { event: "ANDROID_TRANSFER_STARTED", count: 12 },
      { event: "ANDROID_TRANSFER_FAILED", count: 1 },
      { event: "FIRST_AUTHENTICATED_ACTIVATION", count: 7 },
    ]);
    expect(summary.requests).toBe(14);
    expect(summary.transfersStarted).toBe(12);
    expect(summary.authenticatedActivations).toBe(7);
    expect(summary.exactInstallsObservable).toBe(false);
  });

  it("generates school-isolated service worker scripts with Web Push and sensitive-path exclusions", async () => {
    const { generateSchoolServiceWorkerScript } = await import("./pwa/manifest");
    const script = generateSchoolServiceWorkerScript({
      schoolSlug: "sunrise",
      assetVersion: 3,
    });
    expect(script).toContain('arclivo-pwa-sunrise-v3');
    expect(script).toContain('addEventListener("push"');
    expect(script).toContain('addEventListener("notificationclick"');
    expect(script).toContain('!parsed.url.startsWith("//")');
    expect(script).toContain('"/api/"');
    expect(script).toContain('"/portal/"');
    expect(script).toContain("CLEAR_SCHOOL_CACHE");
  });
});
