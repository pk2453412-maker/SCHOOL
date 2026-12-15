import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  automationCacheKey,
  authorizationCacheKey,
  communicationCacheKey,
  dashboardCacheKey,
  domainCacheKey,
  examinationsCacheKey,
  financeCacheKey,
  getCachedValue,
  invalidateSchoolAutomationCache,
  invalidateSchoolCommunicationCache,
  invalidateSchoolDashboardCache,
  invalidateSchoolExaminationsCache,
  invalidateSchoolFinanceCache,
  invalidateSchoolLmsCache,
  lmsCacheKey,
  tenantCacheKey,
  websiteCacheKey,
  websiteSeoResourceCacheKey,
  type RedisCacheClient,
} from "./index";

describe("tenant cache isolation", () => {
  it("uses a different namespace for each school", () => {
    expect(
      tenantCacheKey("test", { schoolId: "62b5f211-2177-4e84-9d99-a138a4d94c82" }, "settings"),
    ).not.toBe(
      tenantCacheKey("test", { schoolId: "72b5f211-2177-4e84-9d99-a138a4d94c82" }, "settings"),
    );
  });

  it("enforces strict tenant isolation and traversal guards on websiteCacheKey", () => {
    const keyA = websiteCacheKey({
      environment: "production",
      schoolId: "62b5f211-2177-4e84-9d99-a138a4d94c82",
      websiteId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
      releaseId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
      pagePath: "/admissions",
      locale: "en",
      hostname: "school-a.example.org",
    });
    const keyB = websiteCacheKey({
      environment: "production",
      schoolId: "72b5f211-2177-4e84-9d99-a138a4d94c82",
      websiteId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
      releaseId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
      pagePath: "/admissions",
      locale: "en",
      hostname: "school-b.example.org",
    });

    expect(keyA).not.toBe(keyB);
    expect(keyA).toContain(":62b5f211-2177-4e84-9d99-a138a4d94c82:");
    expect(() =>
      websiteCacheKey({
        environment: "production",
        schoolId: "62b5f211-2177-4e84-9d99-a138a4d94c82",
        websiteId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
        releaseId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
        pagePath: "../secret",
        locale: "en",
      }),
    ).toThrow(/Invalid website page path/);
  });

  it("rejects malformed or incomplete domain cache keys", () => {
    expect(() => domainCacheKey("test", "single-label")).toThrow(/Invalid domain/);
    expect(() => domainCacheKey("test", "127.0.0.1")).toThrow(/Invalid domain/);
  });

  it("falls back to the data source when Redis is unavailable", async () => {
    const redis: RedisCacheClient = {
      get: vi.fn().mockRejectedValue(new Error("Redis unavailable")),
      set: vi.fn().mockRejectedValue(new Error("Redis unavailable")),
      del: vi.fn().mockResolvedValue(0),
    };
    const load = vi.fn().mockResolvedValue({ value: "database" });
    const onCacheError = vi.fn();

    await expect(
      getCachedValue(redis, {
        key: "arclivo:test:tenant:school:settings",
        ttlSeconds: 30,
        schema: z.object({ value: z.string() }),
        load,
        onCacheError,
      }),
    ).resolves.toEqual({ value: "database" });
    expect(load).toHaveBeenCalledOnce();
    expect(onCacheError).toHaveBeenCalledTimes(2);
  });

  it("isolates sitemap, robots, and redirect cache keys cleanly per school and hostname", () => {
    const smA = websiteSeoResourceCacheKey({
      environment: "production",
      schoolId: "62b5f211-2177-4e84-9d99-a138a4d94c82",
      resource: "sitemap",
      hostname: "school-a.example.org",
    });
    const smB = websiteSeoResourceCacheKey({
      environment: "production",
      schoolId: "72b5f211-2177-4e84-9d99-a138a4d94c82",
      resource: "sitemap",
      hostname: "school-b.example.org",
    });
    expect(smA).not.toBe(smB);
    expect(smA).toContain(
      "arclivo:production:website:62b5f211-2177-4e84-9d99-a138a4d94c82:seo:sitemap:",
    );
  });

  it("isolates dashboardCacheKey across schools, branches, sessions, permissions, and date ranges", async () => {
    const base = {
      environment: "production" as const,
      schoolId: "62b5f211-2177-4e84-9d99-a138a4d94c82",
      branchScope: "all",
      academicSessionId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
      dateRangeKey: "this_month",
      metricKey: "admissions.application_count",
      permissionScopeHash: "a1b2c3d4e5f60708",
    };
    const key1 = dashboardCacheKey(base);
    const keyDifferentSchool = dashboardCacheKey({
      ...base,
      schoolId: "72b5f211-2177-4e84-9d99-a138a4d94c82",
    });
    const keyDifferentBranch = dashboardCacheKey({
      ...base,
      branchScope: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
    });
    const keyDifferentPerms = dashboardCacheKey({
      ...base,
      permissionScopeHash: "0011223344556677",
    });

    expect(new Set([key1, keyDifferentSchool, keyDifferentBranch, keyDifferentPerms]).size).toBe(4);
    expect(() => dashboardCacheKey({ ...base, dateRangeKey: "../bad" })).toThrow();

    const scan = vi.fn().mockResolvedValueOnce(["0", [key1, keyDifferentBranch]]);
    const del = vi.fn().mockResolvedValueOnce(2);
    const removed = await invalidateSchoolDashboardCache(
      { get: vi.fn(), set: vi.fn(), del, scan },
      "production",
      base.schoolId,
    );
    expect(removed).toBe(2);
    expect(del).toHaveBeenCalledWith(key1, keyDifferentBranch);
  });

  it("isolates financeCacheKey per school, domain, branch, and permission scope", async () => {
    const base = {
      environment: "production" as const,
      schoolId: "62b5f211-2177-4e84-9d99-a138a4d94c82",
      branchScope: "all",
      domain: "fees" as const,
      metricKey: "outstanding_summary:2026-27",
      permissionScopeHash: "0123456789abcdef",
    };
    const keyA = financeCacheKey(base);
    const keyB = financeCacheKey({
      ...base,
      schoolId: "72b5f211-2177-4e84-9d99-a138a4d94c82",
    });
    expect(keyA).not.toBe(keyB);
    expect(keyA).toContain(":finance:62b5f211-2177-4e84-9d99-a138a4d94c82:v1:fees:all:");
    expect(() => financeCacheKey({ ...base, metricKey: "../traversal" })).toThrow();

    const scan = vi.fn().mockResolvedValueOnce(["0", [keyA]]);
    const del = vi.fn().mockResolvedValueOnce(1);
    const deleted = await invalidateSchoolFinanceCache(
      { get: vi.fn(), set: vi.fn(), del, scan },
      "production",
      base.schoolId,
    );
    expect(deleted).toBe(1);
    expect(del).toHaveBeenCalledWith(keyA);
  });

  it("isolates examinationsCacheKey per school and invalidates safely", async () => {
    const keyA = examinationsCacheKey({
      environment: "production",
      schoolId: "62b5f211-2177-4e84-9d99-a138a4d94c82",
      branchScope: "all",
      domain: "results",
      metricKey: "published_summary:2026-27",
      permissionScopeHash: "0123456789abcdef",
    });
    const keyB = examinationsCacheKey({
      environment: "production",
      schoolId: "72b5f211-2177-4e84-9d99-a138a4d94c82",
      branchScope: "all",
      domain: "results",
      metricKey: "published_summary:2026-27",
      permissionScopeHash: "0123456789abcdef",
    });
    expect(keyA).not.toBe(keyB);
    const scan = vi.fn().mockResolvedValueOnce(["0", [keyA]]);
    const del = vi.fn().mockResolvedValueOnce(1);
    expect(
      await invalidateSchoolExaminationsCache(
        { get: vi.fn(), set: vi.fn(), del, scan },
        "production",
        "62b5f211-2177-4e84-9d99-a138a4d94c82",
      ),
    ).toBe(1);
  });

  it("isolates lmsCacheKey per school and invalidates safely", async () => {
    const keyA = lmsCacheKey({
      environment: "production",
      schoolId: "62b5f211-2177-4e84-9d99-a138a4d94c82",
      branchScope: "all",
      domain: "courses",
      metricKey: "catalog:2026-27",
      permissionScopeHash: "0123456789abcdef",
    });
    const keyB = lmsCacheKey({
      environment: "production",
      schoolId: "72b5f211-2177-4e84-9d99-a138a4d94c82",
      branchScope: "all",
      domain: "courses",
      metricKey: "catalog:2026-27",
      permissionScopeHash: "0123456789abcdef",
    });
    expect(keyA).not.toBe(keyB);
    const scan = vi.fn().mockResolvedValueOnce(["0", [keyA]]);
    const del = vi.fn().mockResolvedValueOnce(1);
    expect(
      await invalidateSchoolLmsCache(
        { get: vi.fn(), set: vi.fn(), del, scan },
        "production",
        "62b5f211-2177-4e84-9d99-a138a4d94c82",
      ),
    ).toBe(1);
  });

  it("isolates communicationCacheKey per school and invalidates safely", async () => {
    const keyA = communicationCacheKey({
      environment: "production",
      schoolId: "62b5f211-2177-4e84-9d99-a138a4d94c82",
      branchScope: "all",
      domain: "inbox",
      metricKey: "unread:summary",
      permissionScopeHash: "0123456789abcdef",
    });
    const keyB = communicationCacheKey({
      environment: "production",
      schoolId: "72b5f211-2177-4e84-9d99-a138a4d94c82",
      branchScope: "all",
      domain: "inbox",
      metricKey: "unread:summary",
      permissionScopeHash: "0123456789abcdef",
    });
    expect(keyA).not.toBe(keyB);
    const scan = vi.fn().mockResolvedValueOnce(["0", [keyA]]);
    const del = vi.fn().mockResolvedValueOnce(1);
    expect(
      await invalidateSchoolCommunicationCache(
        { get: vi.fn(), set: vi.fn(), del, scan },
        "production",
        "62b5f211-2177-4e84-9d99-a138a4d94c82",
      ),
    ).toBe(1);
  });

  it("isolates automationCacheKey per school and invalidates safely", async () => {
    const keyA = automationCacheKey({
      environment: "production",
      schoolId: "62b5f211-2177-4e84-9d99-a138a4d94c82",
      branchScope: "all",
      domain: "workflows",
      metricKey: "active:list",
      permissionScopeHash: "0123456789abcdef",
    });
    const keyB = automationCacheKey({
      environment: "production",
      schoolId: "72b5f211-2177-4e84-9d99-a138a4d94c82",
      branchScope: "all",
      domain: "workflows",
      metricKey: "active:list",
      permissionScopeHash: "0123456789abcdef",
    });
    expect(keyA).not.toBe(keyB);
    const scan = vi.fn().mockResolvedValueOnce(["0", [keyA]]);
    const del = vi.fn().mockResolvedValueOnce(1);
    expect(
      await invalidateSchoolAutomationCache(
        { get: vi.fn(), set: vi.fn(), del, scan },
        "production",
        "62b5f211-2177-4e84-9d99-a138a4d94c82",
      ),
    ).toBe(1);
  });
});

describe("authorization cache isolation", () => {
  it("normalizes the platform authorization context and scopes keys by membership", () => {
    const key = authorizationCacheKey({
      environment: "development",
      contextId: "platform",
      membershipId: "82b5f211-2177-4e84-9d99-a138a4d94c82",
      policyVersion: 1,
    });
    expect(key).toBe("arclivo:development:authz:platform:82b5f211-2177-4e84-9d99-a138a4d94c82:1");
  });
});
