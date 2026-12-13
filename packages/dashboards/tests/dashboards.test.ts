import { describe, expect, it } from "vitest";
import {
  BI_VISUALIZATION_DESCRIPTORS,
  BI_WIDGET_CATALOG,
  ROLE_DASHBOARD_PRESETS,
  assertDashboardOptimisticConcurrency,
  filterDashboardWidgetsForViewer,
  getRoleDashboardPreset,
  resolveNonOverlappingGrid,
  validateResponsiveGridLayout,
} from "../src/index.js";

describe("@arclivo/dashboards builder engine", () => {
  it("registers all 25 visualization descriptors with accessible table fallbacks and 15 role presets", () => {
    expect(BI_VISUALIZATION_DESCRIPTORS.length).toBe(25);
    expect(BI_VISUALIZATION_DESCRIPTORS.every((d) => d.accessibleTableFallback)).toBe(true);
    expect(ROLE_DASHBOARD_PRESETS.length).toBe(15);
    expect(getRoleDashboardPreset("PRINCIPAL")?.widgetTypeKeys.length).toBeGreaterThan(3);
  });

  it("enforces responsive grid bounds, detects collisions, and resolves clean non-overlapping layouts", () => {
    const collision = validateResponsiveGridLayout([
      { widgetId: "w1", breakpoint: "DESKTOP", x: 0, y: 0, w: 6, h: 3 },
      { widgetId: "w2", breakpoint: "DESKTOP", x: 4, y: 1, w: 6, h: 3 },
    ]);
    expect(collision.valid).toBe(false);

    const outOfBounds = validateResponsiveGridLayout([
      { widgetId: "w1", breakpoint: "MOBILE", x: 2, y: 0, w: 4, h: 2 },
    ]);
    expect(outOfBounds.valid).toBe(false);

    const resolved = resolveNonOverlappingGrid([
      { widgetId: "w1", breakpoint: "DESKTOP", x: 0, y: 0, w: 6, h: 3 },
      { widgetId: "w2", breakpoint: "DESKTOP", x: 4, y: 1, w: 6, h: 3 },
    ]);
    expect(validateResponsiveGridLayout(resolved).valid).toBe(true);
  });

  it("re-filters shared dashboard widgets strictly by current viewer permissions", () => {
    const teacherPerms = new Set(["school.analytics.attendance.view", "school.analytics.academics.view"]);
    const evaluations = filterDashboardWidgetsForViewer({
      widgetTypeKeys: BI_WIDGET_CATALOG.map((w) => w.widgetTypeKey),
      viewerPermissions: teacherPerms,
    });
    const payrollWidget = evaluations.find((e) => e.widgetTypeKey === "kpi.payroll_payable");
    const feeWidget = evaluations.find((e) => e.widgetTypeKey === "kpi.fees_collected");
    const attendanceWidget = evaluations.find((e) => e.widgetTypeKey === "kpi.student_attendance");

    expect(payrollWidget?.visible).toBe(false);
    expect(feeWidget?.visible).toBe(false);
    expect(attendanceWidget?.visible).toBe(true);
  });

  it("detects concurrent dashboard modifications cleanly", () => {
    expect(() => assertDashboardOptimisticConcurrency("tok-a", "tok-b")).toThrow(/CONCURRENCY_CONFLICT/);
    expect(() => assertDashboardOptimisticConcurrency("tok-a", "tok-a")).not.toThrow();
  });
});
