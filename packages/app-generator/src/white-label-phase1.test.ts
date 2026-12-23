import { mkdtemp, rm, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { runInNewContext } from "node:vm";
import { afterAll, describe, expect, it } from "vitest";
import {
  buildApplicationPreviews,
  evaluateBrandingContrast,
  generateAndroidPackageId,
  generateExpoConfigEnvironment,
  generatePwaManifest,
  generateSchoolServiceWorkerScript,
  isReservedAndroidPackage,
  schoolApplicationCreateSchema,
} from "./index";
import { generateAndStoreSchoolBrandAssets, validateUploadedImageBuffer } from "./assets/image-assets";
import { canTransitionBuildState, runAndroidBuildPreflight, sanitizeBuildLogMessage } from "./builds/build-engine";
import {
  assertSchoolHasWhiteLabelEntitlement,
  computeConfigurationSnapshotHash,
  filterAllowedAppFeaturesByEntitlements,
} from "./repositories/white-label-repo";
import {
  buildKeytoolGenArgs,
  generateProvisionedSigningReference,
  verifySigningCertificateMatch,
} from "./signing/keystore";

const tempDirs: string[] = [];

afterAll(async () => {
  await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
});

const THREE_SCHOOLS = [
  {
    name: "Sunrise Public School",
    slug: "sunrise",
    code: "SUNRISE",
    primaryColor: "#DC2626",
    secondaryColor: "#991B1B",
    backgroundColor: "#FFFFFF",
  },
  {
    name: "Oxford International School",
    slug: "oxford",
    code: "OXFORD",
    primaryColor: "#2563EB",
    secondaryColor: "#1E40AF",
    backgroundColor: "#FFFFFF",
  },
  {
    name: "Green Valley School",
    slug: "greenvalley",
    code: "GREENVALLEY",
    primaryColor: "#15803D",
    secondaryColor: "#166534",
    backgroundColor: "#FFFFFF",
  },
] as const;

describe("Phase 1 White-Label App Generator", () => {
  it("keeps another school's cache when its slug extends the current school's slug", async () => {
    const current = "arclivo-pwa-green-valley-v2";
    const previous = "arclivo-pwa-green-valley-v1";
    const neighbor = "arclivo-pwa-green-valley-east-v1";
    const keys = new Set([current, previous, neighbor]);
    type Listener = (event: { waitUntil: (work: Promise<unknown>) => void; data?: unknown }) => void;
    const handlers = new Map<string, Listener>();
    runInNewContext(generateSchoolServiceWorkerScript({ schoolSlug: "green-valley", assetVersion: 2 }), {
      caches: {
        keys: async () => [...keys],
        delete: async (key: string) => keys.delete(key),
      },
      self: {
        addEventListener: (name: string, handler: Listener) => handlers.set(name, handler),
        clients: { claim: async () => undefined },
      },
    });

    let work: Promise<unknown> | undefined;
    const waitUntil = (promise: Promise<unknown>) => { work = promise; };
    handlers.get("activate")?.({ waitUntil });
    await work;
    expect([...keys]).toEqual([current, neighbor]);

    handlers.get("message")?.({ data: { type: "CLEAR_SCHOOL_CACHE" }, waitUntil });
    await work;
    expect([...keys]).toEqual([neighbor]);
  });

  it("generates distinct Android package IDs, Expo env, and isolated PWAs for Sunrise, Oxford, and Green Valley", () => {
    const packages = new Set<string>();
    const pwaScopes = new Set<string>();

    for (const school of THREE_SCHOOLS) {
      const schoolId = randomUUID();
      const applicationId = randomUUID();
      const pkg = generateAndroidPackageId(school.slug);
      expect(isReservedAndroidPackage(pkg)).toBe(true);
      packages.add(pkg);

      const parsed = schoolApplicationCreateSchema.parse({
        schoolId,
        applicationName: school.name,
        shortName: school.code.slice(0, 12),
        applicationVersion: "1.0.0",
        androidPackage: pkg,
        primaryColor: school.primaryColor,
        secondaryColor: school.secondaryColor,
        backgroundColor: school.backgroundColor,
        darkThemeEnabled: true,
        features: ["student", "parent", "teacher", "attendance", "fees"],
      });
      expect(parsed.primaryColor).toBe(school.primaryColor);

      const env = generateExpoConfigEnvironment({
        schoolId,
        applicationId,
        appName: school.name,
        shortName: school.code,
        androidPackage: pkg,
        version: "1.0.0",
        versionCode: 1,
        primaryColor: school.primaryColor,
        secondaryColor: school.secondaryColor,
        backgroundColor: school.backgroundColor,
        apiBaseUrl: "https://api.school.arclivolabs.com",
        startUrl: `/app/${school.slug}/`,
        features: parsed.features,
        schoolCode: school.code,
        schoolName: school.name,
      });
      expect(env.EXPO_PUBLIC_ANDROID_PACKAGE).toBe(pkg);
      expect(env.EXPO_PUBLIC_BRANDED_APP).toBe("true");
      expect(env.EXPO_PUBLIC_PRIMARY_COLOR).toBe(school.primaryColor);

      const manifest = generatePwaManifest(
        {
          schoolId,
          applicationId,
          appName: school.name,
          shortName: school.code,
          androidPackage: pkg,
          version: "1.0.0",
          versionCode: 1,
          primaryColor: school.primaryColor,
          secondaryColor: school.secondaryColor,
          backgroundColor: school.backgroundColor,
          apiBaseUrl: "https://api.school.arclivolabs.com",
          startUrl: `/app/${school.slug}/`,
          features: [],
        },
        `/app/${school.slug}/`,
        school.slug,
      );
      pwaScopes.add(manifest.scope);
      expect(manifest.start_url).toBe(`/app/${school.slug}/launch`);

      const sw = generateSchoolServiceWorkerScript({ schoolSlug: school.slug, assetVersion: 2 });
      expect(sw).toContain(`arclivo-pwa-${school.slug}-v2`);
      expect(sw).toContain('"/api/"');
      expect(sw).toContain('"/portal/"');
      expect(sw).toContain("CLEAR_SCHOOL_CACHE");
      expect(sw).toContain("cache.match(OFFLINE_URL)");
      expect(sw).not.toContain("caches.match(OFFLINE_URL)");
    }

    expect(packages.size).toBe(3);
    expect(pwaScopes.size).toBe(3);
  });

  it("rejects unsafe markup, invalid package IDs, and unreadable color contrast", () => {
    expect(() =>
      schoolApplicationCreateSchema.parse({
        schoolId: randomUUID(),
        applicationName: "<script>alert(1)</script>",
        shortName: "XSS",
      }),
    ).toThrow();

    expect(isReservedAndroidPackage("com.other.school.app")).toBe(false);

    const badContrast = evaluateBrandingContrast({
      primaryColor: "#FFFFFF",
      secondaryColor: "#F8FAFC",
      backgroundColor: "#FFFFFF",
      darkThemeEnabled: false,
    });
    expect(badContrast.passed).toBe(false);
    const brightYellow = evaluateBrandingContrast({
      primaryColor: "#FACC15",
      secondaryColor: "#EAB308",
      backgroundColor: "#FFFFFF",
      darkThemeEnabled: false,
    });
    expect(brightYellow.buttonTextColorOnPrimary).toBe("#000000");
    expect(brightYellow.passed).toBe(true);
    const brokenBody = evaluateBrandingContrast({
      primaryColor: "#4F46E5",
      secondaryColor: "#818CF8",
      backgroundColor: "#101828",
      darkThemeEnabled: true,
    });
    expect(brokenBody.passed).toBe(true);
    const illegibleBody = evaluateBrandingContrast({
      primaryColor: "#808080",
      secondaryColor: "#767676",
      backgroundColor: "#808080",
      darkThemeEnabled: true,
    });
    expect(illegibleBody.passed).toBe(false);
    expect(illegibleBody.errors.length).toBeGreaterThan(0);
  });

  it("synthesizes real PNG icon assets and blocks SVG/XSS uploads via magic bytes", async () => {
    const tmpRoot = await mkdtemp(path.join(os.tmpdir(), "arclivo-wl-assets-"));
    tempDirs.push(tmpRoot);
    const prevStorage = process.env.STORAGE_ROOT;
    process.env.STORAGE_ROOT = tmpRoot;
    delete process.env.MOBILE_ASSET_ROOT;

    try {
      const schoolId = randomUUID();
      const appId = randomUUID();
      const assets = await generateAndStoreSchoolBrandAssets({
        schoolId,
        applicationId: appId,
        primaryColor: "#DC2626",
        secondaryColor: "#991B1B",
        backgroundColor: "#FFFFFF",
        brandingVersion: 1,
      });
      expect(assets.length).toBeGreaterThanOrEqual(10);
      const icon192 = assets.find((a) => a.assetKind === "icon-192");
      expect(icon192).toBeDefined();
      const diskBytes = await readFile(path.join(tmpRoot, "app-assets", schoolId, appId, icon192!.fileName));
      expect(diskBytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBe(true);

      const pngValidation = validateUploadedImageBuffer(diskBytes, "image/png", { minWidth: 192, minHeight: 192 });
      expect(pngValidation.valid).toBe(true);
      expect(pngValidation.width).toBe(192);
      expect(pngValidation.height).toBe(192);

      const svgAttempt = validateUploadedImageBuffer(Buffer.from("<svg><script>evil()</script></svg>"), "image/png");
      expect(svgAttempt.valid).toBe(false);

      const spoofedMime = validateUploadedImageBuffer(diskBytes, "image/jpeg");
      expect(spoofedMime.valid).toBe(false);
    } finally {
      if (prevStorage === undefined) delete process.env.STORAGE_ROOT;
      else process.env.STORAGE_ROOT = prevStorage;
    }
  });

  it("enforces build state transitions, secret log sanitization, signing verification, entitlements, and previews", async () => {
    expect(canTransitionBuildState("QUEUED", "PREPARING")).toBe(true);
    expect(canTransitionBuildState("COMPLETED", "FAILED")).toBe(false);

    const sanitized = sanitizeBuildLogMessage(
      "cmd --storepass=MySecret123 Authorization: Bearer abc.def.ghi postgresql://user:pass@host/db",
    );
    expect(sanitized).not.toContain("MySecret123");
    expect(sanitized).not.toContain("abc.def.ghi");
    expect(sanitized).not.toContain("user:pass");
    expect(sanitized).toContain("[REDACTED]");

    const schoolId = randomUUID();
    const appId = randomUUID();
    const signing = generateProvisionedSigningReference({
      schoolId,
      applicationId: appId,
      androidPackage: "com.arclivolabs.school.sunrise",
    });
    expect(signing.certificateFingerprint).toHaveLength(95);
    expect(verifySigningCertificateMatch(signing.certificateFingerprint, signing.certificateFingerprint)).toBe(true);
    expect(verifySigningCertificateMatch(signing.certificateFingerprint, "00:".repeat(31) + "00")).toBe(false);

    const args = buildKeytoolGenArgs({
      keystorePath: "/tmp/test.keystore",
      alias: "arclivo_key",
      storePass: "pass1",
      keyPass: "pass2",
      schoolName: "Sunrise $(whoami)",
      androidPackage: "com.arclivolabs.school.sunrise",
    });
    expect(args).toContain("-genkeypair");
    expect(args.join(" ")).not.toContain("$(whoami)");

    expect(() =>
      assertSchoolHasWhiteLabelEntitlement([{ key: "mobile-app", enabled: false }]),
    ).toThrow();
    const entEval = filterAllowedAppFeaturesByEntitlements(
      ["student", "fees", "hostel"],
      [
        { key: "student-management", enabled: true },
        { key: "fees", enabled: true },
        { key: "hostel", enabled: false },
      ],
    );
    expect(entEval.allowed).toEqual(["student", "fees"]);
    expect(entEval.blocked).toEqual([{ featureKey: "hostel", entitlementKey: "hostel" }]);

    const hashA = computeConfigurationSnapshotHash({ b: 2, a: 1 });
    const hashB = computeConfigurationSnapshotHash({ a: 1, b: 2 });
    expect(hashA).toBe(hashB);

    const previews = buildApplicationPreviews({
      schoolName: "Oxford International School",
      schoolCode: "OXFORD",
      applicationName: "Oxford International School",
      shortName: "Oxford",
      primaryColor: "#2563EB",
      secondaryColor: "#1E40AF",
      backgroundColor: "#FFFFFF",
      darkThemeEnabled: true,
      androidPackage: "com.arclivolabs.school.oxford",
      version: "1.0.0",
      versionCode: 1,
      enabledFeatures: ["student", "parent"],
    });
    expect(previews.length).toBe(20); // 2 platforms x 2 themes x 5 role screens
    expect(previews.every((p) => p.isDemonstrationPreview)).toBe(true);

    const preflight = await runAndroidBuildPreflight();
    expect(preflight.cpuCount).toBeGreaterThan(0);
    expect(preflight.tools.node.available).toBe(true);
  });
});
