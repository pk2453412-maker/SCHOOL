import { describe, expect, it } from "vitest";
import {
  getStudentScheduleState,
  resolveStudentDashboardSection,
} from "../../apps/web/src/server/mobile/student-dashboard-metrics";

describe("Student dashboard metrics", () => {
  const periods = [
    { startMinute: 600, endMinute: 645 },
    { startMinute: 480, endMinute: 525 },
  ];

  it("treats the last period end as the beginning of after-school time", () => {
    expect(
      getStudentScheduleState({
        currentMinutesOfDay: 644,
        isHoliday: false,
        isWeekend: false,
        hasExam: false,
        teachingPeriods: periods,
      }),
    ).toBe("IN_SCHOOL");
    expect(
      getStudentScheduleState({
        currentMinutesOfDay: 645,
        isHoliday: false,
        isWeekend: false,
        hasExam: false,
        teachingPeriods: periods,
      }),
    ).toBe("AFTER_SCHOOL");
  });

  it("keeps holiday, weekend and exam state precedence and ignores invalid periods", () => {
    const base = {
      currentMinutesOfDay: 800,
      isHoliday: false,
      isWeekend: false,
      hasExam: false,
      teachingPeriods: [{ startMinute: 800, endMinute: 800 }],
    };
    expect(getStudentScheduleState({ ...base, isHoliday: true, isWeekend: true, hasExam: true })).toBe("HOLIDAY");
    expect(getStudentScheduleState({ ...base, isWeekend: true, hasExam: true })).toBe("WEEKEND");
    expect(getStudentScheduleState({ ...base, hasExam: true })).toBe("EXAM_PERIOD");
    expect(getStudentScheduleState(base)).toBe("NO_CLASSES");
  });

  it("marks sections that fell back after a dashboard query failed", async () => {
    const unavailable = new Set<string>();
    const result = await resolveStudentDashboardSection(
      Promise.reject(new Error("network unavailable")),
      "homework",
      unavailable,
      [],
    );
    expect(result).toEqual([]);
    expect([...unavailable]).toEqual(["homework"]);
  });

  it("does not mark successful dashboard sections as unavailable", async () => {
    const unavailable = new Set<string>();
    await expect(
      resolveStudentDashboardSection(Promise.resolve(4), "results", unavailable, 0),
    ).resolves.toBe(4);
    expect(unavailable.size).toBe(0);
  });
});
