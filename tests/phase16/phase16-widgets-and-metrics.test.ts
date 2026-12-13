import { describe, expect, it } from "vitest";
import {
  dashboardWidgetRegistry,
  getDashboardWidgetDefinition,
  isWidgetPermittedForSubject,
} from "@/features/dashboard-widgets/widget-registry";
import {
  resolvePermittedDashboardLayout,
} from "@/features/dashboard-widgets/dashboard-presets";
import { resolveAvailableQuickActions } from "@/features/dashboard-widgets/quick-actions";
import {
  resolveDashboardDateRange,
} from "@/server/dashboard/dashboard.service";
import { checkGlobalSearchRateLimit } from "@/server/search/search.service";
import {
  dashboardCacheKey,
  dashboardCachePrefix,
  invalidateSchoolDashboardCache,
} from "@arclivo/cache";

describe("Phase 16 Widget Registry, Metrics Date Filter, Search Rate Limit & Cache Isolation", () => {
  it("registers 51 active PostgreSQL widgets (including Phase 17 student, Phase 18 HR, Phase 19 academic & Phase 20 attendance/leave widgets) and 12 planned future widgets without fabricated data providers", () => {
    const available = dashboardWidgetRegistry.filter((w) => w.implementationStatus === "AVAILABLE");
    const planned = dashboardWidgetRegistry.filter((w) => w.implementationStatus === "PLANNED");

    expect(available).toHaveLength(51);
    expect(planned).toHaveLength(12);
    expect(planned.every((w) => w.dataProviderId.startsWith("future."))).toBe(true);

    // Current-state metrics do not accept misleading date filters
    expect(getDashboardWidgetDefinition("subscription.storage_usage")?.supportsDateFilter).toBe(false);
    expect(getDashboardWidgetDefinition("subscription.plan_overview")?.supportsDateFilter).toBe(false);
    expect(getDashboardWidgetDefinition("admissions.application_count")?.supportsDateFilter).toBe(true);
  });

  it("blocks Branch Admin or unentitled roles from viewing SCHOOL-only or unentitled widgets via custom layout injection", () => {
    const branchAdminCtx = {
      permissions: new Set(["school.dashboard.view", "branches.view", "school.admission_applications.view"]),
      enabledFeatures: new Set(["website-builder"]),
      branchScopeMode: "SINGLE_BRANCH" as const,
      hasSchoolWideAccess: false,
    };

    const billingWidget = getDashboardWidgetDefinition("subscription.plan_overview")!;
    const subCheck = isWidgetPermittedForSubject(billingWidget, branchAdminCtx);
    expect(subCheck.allowed).toBe(false);

    // Attempted preference tampering injecting unauthorized billing & website widgets must strip them
    const resolved = resolvePermittedDashboardLayout({
      presetKey: "BRANCH_ADMIN",
      savedWidgets: [
        { widgetKey: "subscription.plan_overview", size: "md", order: 1, visible: true },
        { widgetKey: "website.status_overview", size: "md", order: 2, visible: true },
        { widgetKey: "school.branch_count", size: "sm", order: 3, visible: true },
      ],
      ...branchAdminCtx,
    });

    expect(resolved.widgets.map((w) => w.widgetKey)).toEqual(["school.branch_count"]);
  });

  it("computes timezone-aware date filters accurately and rejects > 366 day custom queries", () => {
    const fixedNow = new Date("2026-12-15T10:30:00.000Z");

    const today = resolveDashboardDateRange({
      preset: "today",
      timezone: "UTC",
      now: fixedNow,
    });
    expect(today.startIso.slice(0, 10)).toBe("2026-12-15");
    expect(today.endIso.slice(0, 10)).toBe("2026-12-15");

    const prevMonth = resolveDashboardDateRange({
      preset: "previous_month",
      timezone: "UTC",
      now: fixedNow,
    });
    expect(prevMonth.startIso.slice(0, 10)).toBe("2026-11-01");
    expect(prevMonth.endIso.slice(0, 10)).toBe("2026-11-30");

    // Custom window > 366 days falls back safely to bounded this_month
    const oversizedCustom = resolveDashboardDateRange({
      preset: "custom",
      startDate: "2020-01-01",
      endDate: "2026-12-15",
      timezone: "UTC",
      now: fixedNow,
    });
    expect(oversizedCustom.preset).toBe("this_month");
  });

  it("keeps quick actions strictly permission-gated and never exposes PLANNED action buttons", () => {
    const actions = resolveAvailableQuickActions({
      schoolStatus: "ACTIVE",
      permissions: new Set(["school.dashboard.view", "school.support.create", "students.create", "fees.collect"]),
      enabledFeatures: new Set(["student-management", "fees"]),
    });

    expect(actions.map((a) => a.key)).toEqual(["create_support_ticket", "add_student"]);
  });

  it("enforces search rate limiting and strict multi-dimensional Redis dashboard cache key isolation", async () => {
    const userId = "00000000-0000-4000-8000-000000000001";
    const schoolA = "11111111-1111-4111-8111-111111111101";
    const schoolB = "11111111-1111-4111-8111-111111111102";

    const nowMs = Date.now() + 120_000;
    for (let i = 0; i < 45; i += 1) {
      expect(checkGlobalSearchRateLimit(userId, schoolA, nowMs).allowed).toBe(true);
    }
    expect(checkGlobalSearchRateLimit(userId, schoolA, nowMs).allowed).toBe(false);
    // Different school tenant does not collide with schoolA rate bucket
    expect(checkGlobalSearchRateLimit(userId, schoolB, nowMs).allowed).toBe(true);

    const keyA = dashboardCacheKey({
      environment: "test",
      schoolId: schoolA,
      branchScope: "all",
      academicSessionId: "none",
      dateRangeKey: "this_month",
      metricKey: "admissions.application_count",
      permissionScopeHash: "abcdef123456",
    });
    const keyB = dashboardCacheKey({
      environment: "test",
      schoolId: schoolB,
      branchScope: "all",
      academicSessionId: "none",
      dateRangeKey: "this_month",
      metricKey: "admissions.application_count",
      permissionScopeHash: "abcdef123456",
    });
    expect(keyA).not.toBe(keyB);
    expect(keyA.startsWith(dashboardCachePrefix("test", schoolA))).toBe(true);

    const stored = new Map<string, string>([
      [keyA, "{}"],
      [keyB, "{}"],
    ]);
    const deleted = await invalidateSchoolDashboardCache(
      {
        get: async (k) => stored.get(k) ?? null,
        set: async (k, v) => {
          stored.set(k, v);
          return "OK";
        },
        scan: async (_cursor, _match, pattern) => {
          const prefix = pattern.replace(/\*$/, "");
          return ["0", [...stored.keys()].filter((k) => k.startsWith(prefix))];
        },
        del: async (...keys) => {
          let cnt = 0;
          for (const k of keys) {
            if (stored.delete(k)) cnt += 1;
          }
          return cnt;
        },
      },
      "test",
      schoolA,
    );
    expect(deleted).toBe(1);
    expect(stored.has(keyA)).toBe(false);
    expect(stored.has(keyB)).toBe(true);
  });
});
