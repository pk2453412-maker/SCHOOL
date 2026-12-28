import { describe, expect, it } from "vitest";
import { dashboardPresetRegistry } from "../../apps/web/src/features/dashboard-widgets/dashboard-presets";
import {
  countUncoveredPrincipalSlots,
  selectPrincipalApprovals,
  getPrincipalDashboardDateIso,
  selectUpcomingPrincipalExams,
  selectUpcomingSchoolExams,
} from "../../apps/web/src/server/mobile/principal-dashboard-metrics";

describe("Principal dashboard metrics", () => {
  it("separates decisions from routine tasks and counts a leave application only once", () => {
    const date = new Date("2026-07-15T00:00:00Z");
    const queue = selectPrincipalApprovals([
      { id: "setup", category: "SCHOOL_SETUP" },
      { id: "help", category: "SUPPORT_RESPONSE" },
      { id: "billing", category: "SUBSCRIPTION_RENEWAL" },
      { id: "automation", category: "AUTOMATION_TASK" },
      { id: "attendance", category: "ATTENDANCE_SUBMISSION" },
      { id: "leave-app:one", category: "LEAVE_APPROVAL" },
      { id: "placement:123", category: "ADMISSION_REVIEW" },
      { id: "admission:123", category: "ADMISSION_REVIEW" },
      { id: "cms", category: "CMS_APPROVAL" },
      { id: "publish", category: "WEBSITE_PUBLICATION" },
      { id: "auto", category: "AUTOMATION_APPROVAL" },
    ], [
      { id: "one", status: "SUBMITTED", startDate: date },
      { id: "two", status: "PENDING_APPROVAL", startDate: date },
      { id: "three", status: "APPROVED", startDate: date },
    ], [
      { id: "fix", status: "PENDING", attendanceDate: date },
      { id: "done", status: "REJECTED", attendanceDate: date },
    ]);
    expect(queue.map(({ id }) => id)).toEqual([
      "leave-app:one", "leave-app:two", "correction:fix", "admission:123", "cms", "publish", "auto",
    ]);
  });

  it("matches teaching slots by employee ID even with duplicate names and active substitutes", () => {
    const teachers = [{ employeeId: "emp51", displayName: "A. Singh" }];
    const slots = [
      { teacher_employee_id: "emp51", teacher_name: "A. Singh", activeOverride: null },
      { teacher_employee_id: "emp52", teacher_name: "A. Singh", activeOverride: null },
      { teacher_employee_id: "emp51", teacher_name: "A. Singh", activeOverride: { id: "sub" } },
    ];
    expect(countUncoveredPrincipalSlots(teachers, slots)).toBe(1);
  });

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
