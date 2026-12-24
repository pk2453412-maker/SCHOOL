import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cancelAndroidBuild,
  createSchoolMobileApp,
  generateSchoolPwaPackage,
  getOrProvisionSigningKey,
  getPublicSchoolAppConfig,
  openAuthenticatedAndroidArtifact,
  retryAndroidBuild,
  triggerAndroidAppBuild,
} from "./mobile-apps.service";

const { mocks } = vi.hoisted(() => ({
  mocks: {
    authorizedPermissions: new Set<string>(),
    entitlements: [] as Array<{ key: string; enabled: boolean }>,
    schools: new Map<string, { id: string; name: string; slug: string; schoolCode: string; status: string }>(),
    apps: new Map<string, Record<string, unknown>>(),
    identifiers: new Map<string, Record<string, unknown>>(),
    brandings: new Map<string, Record<string, unknown>>(),
    configs: new Map<string, Record<string, unknown>>(),
    versions: new Map<string, Array<Record<string, unknown>>>(),
    features: new Map<string, Array<{ featureKey: string; enabled: boolean }>>(),
    signingKeys: new Map<string, Array<Record<string, unknown>>>(),
    builds: new Map<string, Record<string, unknown>>(),
    buildJobs: new Map<string, Record<string, unknown>>(),
    artifacts: new Map<string, Record<string, unknown>>(),
    pwaManifests: new Map<string, Record<string, unknown>>(),
    audits: [] as Array<Record<string, unknown>>,
    queueAdd: vi.fn(async () => ({ id: "test-build-job" })),
  },
}));

vi.mock("ioredis", () => ({
  default: vi.fn(function RedisMock() { return { quit: vi.fn(async () => "OK") }; }),
}));

vi.mock("bullmq", () => ({
  Queue: vi.fn(function QueueMock() { return { add: mocks.queueAdd, close: vi.fn(async () => undefined) }; }),
}));

vi.mock("@arclivo/permissions/server", () => ({
  authorizePlatformPermissionInTransaction: vi.fn(
    async (_tx: unknown, input: { permission: string }) => ({
      allowed: mocks.authorizedPermissions.has(input.permission),
      reason: mocks.authorizedPermissions.has(input.permission) ? null : `Missing ${input.permission}`,
    }),
  ),
}));

vi.mock("@arclivo/database/features", () => ({
  getSchoolFeatureEntitlements: vi.fn(async () => mocks.entitlements),
}));

vi.mock("@arclivo/database/tenant", () => ({
  withPlatformTransaction: vi.fn(async (_db: unknown, _ctx: unknown, fn: (tx: unknown) => Promise<unknown>) => fn(createTx())),
  withTenantTransaction: vi.fn(async (_db: unknown, _ctx: unknown, fn: (tx: unknown) => Promise<unknown>) => fn(createTx())),
}));

vi.mock("@arclivo/database/client", () => ({
  getPrismaClient: vi.fn(() => createTx()),
}));

function createTx() {
  return {
    $queryRaw: vi.fn(async () => []),
    school: {
      findUnique: vi.fn(async ({ where }: { where: { id?: string; slug?: string } }) => {
        if (where.id) return mocks.schools.get(where.id) ?? null;
        if (where.slug) return [...mocks.schools.values()].find((s) => s.slug === where.slug) ?? null;
        return null;
      }),
    },
    schoolApplication: {
      findUnique: vi.fn(async ({ where }: { where: { id?: string; schoolId?: string } }) => {
        const app = where.id
          ? mocks.apps.get(where.id)
          : [...mocks.apps.values()].find((a) => a.schoolId === where.schoolId);
        if (!app) return null;
        const id = app.id as string;
        const schoolId = app.schoolId as string;
        return {
          ...app,
          school: mocks.schools.get(schoolId),
          identifier: [...mocks.identifiers.values()].find((i) => i.applicationId === id) ?? null,
          branding: mocks.brandings.get(id) ?? null,
          configuration: mocks.configs.get(id) ?? null,
          features: mocks.features.get(id) ?? [],
          signingKeys: mocks.signingKeys.get(id) ?? [],
        };
      }),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        mocks.apps.set(data.id as string, { ...data, updatedAt: new Date() });
        return data;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const existing = mocks.apps.get(where.id) ?? {};
        const next = { ...existing, ...data, updatedAt: new Date() };
        mocks.apps.set(where.id, next);
        return next;
      }),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    applicationIdentifier: {
      findUnique: vi.fn(async ({ where }: { where: { androidPackage?: string } }) => {
        if (!where.androidPackage) return null;
        return [...mocks.identifiers.values()].find((i) => i.androidPackage === where.androidPackage) ?? null;
      }),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        mocks.identifiers.set(data.id as string, data);
        return data;
      }),
    },
    schoolApplicationBranding: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { ...data, brandingVersion: 1 };
        mocks.brandings.set(data.applicationId as string, row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: { where: { applicationId: string }; data: Record<string, unknown> }) => {
        const prev = mocks.brandings.get(where.applicationId) ?? {};
        const next = { ...prev, ...data };
        mocks.brandings.set(where.applicationId, next);
        return next;
      }),
    },
    schoolApplicationConfiguration: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        mocks.configs.set(data.applicationId as string, { ...data, configurationRevision: 1 });
        return data;
      }),
      update: vi.fn(async ({ where, data }: { where: { applicationId: string }; data: Record<string, unknown> }) => {
        const prev = mocks.configs.get(where.applicationId) ?? {};
        const next = { ...prev, ...data };
        mocks.configs.set(where.applicationId, next);
        return next;
      }),
    },
    applicationVersion: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const list = mocks.versions.get(data.applicationId as string) ?? [];
        list.unshift(data);
        mocks.versions.set(data.applicationId as string, list);
        return data;
      }),
      findFirst: vi.fn(async ({ where }: { where: { applicationId: string } }) => {
        return (mocks.versions.get(where.applicationId) ?? [])[0] ?? null;
      }),
    },
    schoolApplicationFeature: {
      createMany: vi.fn(async ({ data }: { data: Array<{ applicationId: string; featureKey: string; enabled: boolean }> }) => {
        const appId = data[0]?.applicationId;
        if (appId) mocks.features.set(appId, data.map((d) => ({ featureKey: d.featureKey, enabled: d.enabled })));
      }),
    },
    androidSigningKeyReference: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const list = mocks.signingKeys.get(data.applicationId as string) ?? [];
        const created = { ...data, createdAt: new Date(), rotatedAt: null };
        list.unshift(created);
        mocks.signingKeys.set(data.applicationId as string, list);
        return created;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        for (const list of mocks.signingKeys.values()) {
          const idx = list.findIndex((k) => k.id === where.id);
          if (idx >= 0) {
            list[idx] = { ...list[idx], ...data };
            return list[idx];
          }
        }
        return null;
      }),
    },
    pWAManifestConfiguration: {
      findUnique: vi.fn(async ({ where }: { where: { applicationId: string } }) => mocks.pwaManifests.get(where.applicationId) ?? null),
      upsert: vi.fn(async ({ where, create, update }: { where: { applicationId: string }; create: Record<string, unknown>; update: Record<string, unknown> }) => {
        const existing = mocks.pwaManifests.get(where.applicationId);
        const saved = existing ? { ...existing, ...update } : create;
        mocks.pwaManifests.set(where.applicationId, saved);
        return saved;
      }),
    },
    pWAGeneratedAsset: {
      upsert: vi.fn(async () => ({})),
    },
    applicationPreview: {
      upsert: vi.fn(async () => ({})),
    },
    androidBuild: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        mocks.builds.set(data.id as string, { ...data });
        return data;
      }),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const b = mocks.builds.get(where.id);
        if (!b) return null;
        const appVersions = mocks.versions.get(b.applicationId as string) ?? [];
        return { ...b, version: appVersions[0] ?? { versionCode: 1, versionName: "1.0.0" } };
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const existing = mocks.builds.get(where.id) ?? {};
        const next = { ...existing, ...data };
        mocks.builds.set(where.id, next);
        return next;
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const existing = mocks.builds.get(where.id);
        if (!existing) return { count: 0 };
        mocks.builds.set(where.id, { ...existing, ...data });
        return { count: 1 };
      }),
    },
    androidBuildArtifact: {
      findFirst: vi.fn(async ({ where }: { where: { buildId: string } }) => mocks.artifacts.get(where.buildId) ?? null),
    },
    applicationBuildJob: {
      findUnique: vi.fn(async ({ where }: { where: { idempotencyKey: string } }) => {
        return [...mocks.buildJobs.values()].find((j) => j.idempotencyKey === where.idempotencyKey) ?? null;
      }),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        mocks.buildJobs.set(data.id as string, data);
        return data;
      }),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    applicationBuildLog: {
      create: vi.fn(async () => ({})),
    },
    applicationAuditEvent: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        mocks.audits.push(data);
        return data;
      }),
    },
  };
}

const actor = { userId: randomUUID(), platformMembershipId: randomUUID(), twoFactorVerifiedAt: new Date() };
const storageTemps: string[] = [];

afterAll(async () => {
  await Promise.all(storageTemps.map((d) => rm(d, { recursive: true, force: true })));
});

beforeEach(async () => {
  mocks.authorizedPermissions = new Set([
    "platform.mobile_apps.view",
    "platform.mobile_apps.create",
    "platform.mobile_apps.edit",
    "platform.mobile_apps.manage_branding",
    "platform.mobile_apps.manage_features",
    "platform.mobile_apps.build_android",
    "platform.mobile_apps.generate_pwa",
    "platform.mobile_apps.view_build_logs",
    "platform.mobile_apps.cancel_build",
    "platform.mobile_apps.retry_build",
    "platform.mobile_apps.manage_signing",
    "platform.mobile_apps.download_artifacts",
  ]);
  mocks.entitlements = [
    { key: "mobile-app", enabled: true },
    { key: "student-management", enabled: true },
    { key: "attendance", enabled: true },
    { key: "fees", enabled: true },
  ];
  mocks.schools.clear();
  mocks.apps.clear();
  mocks.identifiers.clear();
  mocks.brandings.clear();
  mocks.configs.clear();
  mocks.versions.clear();
  mocks.features.clear();
  mocks.signingKeys.clear();
  mocks.builds.clear();
  mocks.buildJobs.clear();
  mocks.artifacts.clear();
  mocks.pwaManifests.clear();
  mocks.audits.length = 0;

  const tmp = await mkdtemp(path.join(os.tmpdir(), "arclivo-wl-svc-"));
  storageTemps.push(tmp);
  process.env.STORAGE_ROOT = tmp;
  delete process.env.MOBILE_ASSET_ROOT;
  delete process.env.REDIS_URL;
});

describe("White-label Phase 1 Backend Service (3 Schools, RBAC, Entitlements, Build Lifecycle)", () => {
  it("creates 3 independent schools (Sunrise Red, Oxford Blue, Green Valley Green) without leakage", async () => {
    const specs = [
      { name: "Sunrise Public School", slug: "sunrise", code: "SUNRISE", color: "#DC2626" },
      { name: "Oxford International School", slug: "oxford", code: "OXFORD", color: "#2563EB" },
      { name: "Green Valley School", slug: "greenvalley", code: "GREENVALLEY", color: "#15803D" },
    ];

    for (const s of specs) {
      const schoolId = randomUUID();
      mocks.schools.set(schoolId, { id: schoolId, name: s.name, slug: s.slug, schoolCode: s.code, status: "ACTIVE" });

      const created = await createSchoolMobileApp(actor, {
        schoolId,
        applicationName: s.name,
        shortName: s.code,
        primaryColor: s.color,
        secondaryColor: "#111827",
        backgroundColor: "#FFFFFF",
        features: ["student", "parent", "attendance"],
      });
      expect(created?.applicationName).toBe(s.name);

      await generateSchoolPwaPackage(actor, created!.id as string);
      const publicCfg = await getPublicSchoolAppConfig({ schoolSlug: s.slug });
      expect(publicCfg?.schoolCode).toBe(s.code);
      expect(publicCfg?.branding?.primaryColor).toBe(s.color);
      expect(publicCfg?.androidPackage).toBe(`com.arclivolabs.school.${s.slug}`);
      expect(publicCfg?.startUrl).toBe(`/app/${s.slug}/`);
    }
  });

  it("rejects duplicate Android packages and blocked subscription features", async () => {
    const s1 = randomUUID();
    const s2 = randomUUID();
    mocks.schools.set(s1, { id: s1, name: "Sunrise", slug: "sunrise", schoolCode: "SUN1", status: "ACTIVE" });
    mocks.schools.set(s2, { id: s2, name: "Oxford", slug: "oxford", schoolCode: "OXF1", status: "ACTIVE" });

    await createSchoolMobileApp(actor, {
      schoolId: s1,
      applicationName: "Sunrise App",
      shortName: "Sunrise",
      androidPackage: "com.arclivolabs.school.sharedslug",
      features: ["student"],
    });

    await expect(
      createSchoolMobileApp(actor, {
        schoolId: s2,
        applicationName: "Oxford App",
        shortName: "Oxford",
        androidPackage: "com.arclivolabs.school.sharedslug",
        features: ["student"],
      }),
    ).rejects.toThrow(/already reserved/i);

    mocks.entitlements = [{ key: "mobile-app", enabled: true }, { key: "hostel", enabled: false }];
    await expect(
      createSchoolMobileApp(actor, {
        schoolId: s2,
        applicationName: "Oxford App",
        shortName: "Oxford",
        features: ["hostel"],
      }),
    ).rejects.toThrow(/subscription entitlements/i);
  });

  it("enforces granular RBAC permissions (including isolated manage_signing and secret non-exposure)", async () => {
    const s1 = randomUUID();
    mocks.schools.set(s1, { id: s1, name: "Sunrise", slug: "sunrise", schoolCode: "SUN2", status: "ACTIVE" });
    const app = await createSchoolMobileApp(actor, {
      schoolId: s1,
      applicationName: "Sunrise App",
      shortName: "Sunrise",
      features: ["student"],
    });
    const appId = app!.id as string;
    mocks.signingKeys.set(appId, [{
      id: randomUUID(), provider: "HSM", certificateFingerprint: Array.from({ length: 32 }, () => "AB").join(":"),
      ownershipDocumented: false, encryptedSecretKeyRef: "hsm://arclivo-signing/test-key", createdAt: new Date(), rotatedAt: null,
    }]);

    // Mask signing reference - never expose plaintext password or raw file path
    const keyView = await getOrProvisionSigningKey(actor, appId);
    expect(keyView.signingKey?.certificateFingerprint).toHaveLength(95);
    expect(keyView.signingKey?.maskedKeyRef).toBe("vault://signing-isolated/test-key");

    // Role lacking manage_signing even if holding legacy platform.mobile.manage must be denied 403
    mocks.authorizedPermissions = new Set(["platform.mobile_apps.view", "platform.mobile.manage"]);
    await expect(getOrProvisionSigningKey(actor, appId)).rejects.toThrow(/manage_signing/i);

    // Role lacking download_artifacts cannot download APK artifact
    const buildId = randomUUID();
    mocks.artifacts.set(buildId, { id: randomUUID(), buildId, schoolId: s1, build: { applicationId: appId } });
    await expect(openAuthenticatedAndroidArtifact(actor, buildId)).rejects.toThrow(/download_artifacts/i);
  });

  it("supports build queueing, cancellation, and retry cleanly", async () => {
    process.env.REDIS_URL = "redis://test.invalid:6379";
    const s1 = randomUUID();
    mocks.schools.set(s1, { id: s1, name: "Green Valley", slug: "greenvalley", schoolCode: "GV1", status: "ACTIVE" });
    const app = await createSchoolMobileApp(actor, {
      schoolId: s1,
      applicationName: "Green Valley App",
      shortName: "GVS",
      primaryColor: "#15803D",
      features: ["student"],
    });

    const build = (await triggerAndroidAppBuild(actor, app!.id as string)) as { id: string; status: string };
    expect(build.status).toBe("QUEUED");

    const cancelled = (await cancelAndroidBuild(actor, build.id)) as { status: string };
    expect(cancelled.status).toBe("CANCELLED");

    const retriedJob = (await retryAndroidBuild(actor, build.id)) as { status: string };
    expect(retriedJob.status).toBe("QUEUED");
  });
});
