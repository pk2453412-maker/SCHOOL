import { describe, expect, it } from "vitest";
import { dashboardPresetRegistry } from "../../apps/web/src/features/dashboard-widgets/dashboard-presets";
import {
  getPrincipalDashboardDateIso,
  selectUpcomingPrincipalExams,
  selectUpcomingSchoolExams,
} from "../../apps/web/src/server/mobile/principal-dashboard-metrics";

describe("Principal dashboard metrics", () => {
  it("uses the school-local date for attendance and timetable summaries", () => {
    expect(
      getPrincipalDashboardDateIso("Asia/Kolkata", new Date("2026-12-31T20:00:00.000Z")),
    ).toBe("2027-01-01");
  });

  it("shows only active upcoming exams, nearest first, with a bounded result count", () => {
    const exams = [
      { id: "far", status: "SCHEDULED", startDate: "2027-06-01" },
      { id: "past", status: "SCHEDULED", startDate: "2026-12-31" },
      { id: "done", status: "COMPLETED", startDate: "2027-01-02" },
      { id: "cancelled", status: "CANCELLED", startDate: "2027-01-03" },
      { id: "soon", status: "SCHEDULE_PUBLISHED", startDate: "2027-01-15" },
      { id: "today", status: "IN_PROGRESS", startDate: "2027-01-01" },
    ];

    expect(selectUpcomingPrincipalExams(exams, "2027-01-01", 2).map((exam) => exam.id)).toEqual([
      "today",
      "soon",
    ]);
  });

  it("applies the same upcoming exam contract to school leadership dashboards", () => {
    const exams = [
      { id: "completed", status: "COMPLETED", startDate: "2027-01-03" },
      { id: "cancelled", status: "CANCELLED", startDate: "2027-01-02" },
      { id: "next", status: "SCHEDULE_PUBLISHED", startDate: "2027-01-05" },
      { id: "past", status: "SCHEDULED", startDate: "2026-12-31" },
    ];

    expect(selectUpcomingSchoolExams(exams, "2027-01-01").map((exam) => exam.id)).toEqual([
      "next",
    ]);
  });

  it("includes staff count in the Principal dashboard preset", () => {
    const principalPreset = dashboardPresetRegistry.find((preset) => preset.key === "PRINCIPAL");
    expect(principalPreset?.widgets.map((widget) => widget.widgetKey)).toContain("hr.employee_count");
  });
});
