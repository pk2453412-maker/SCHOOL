import { describe, it, expect } from "vitest";
import {
  attendanceStatus,
  attendancePercent,
  attendanceRange,
  attendanceCorrectionAllowed,
  attendanceWeekdays,
  shiftAttendanceMonth,
} from "./student-attendance";

describe("Student attendance", () => {
  it("keeps zero separate from unavailable attendance", () => {
    expect(attendancePercent(0)).toBe("0%");
    expect(attendancePercent(null)).toBe("—");
    expect(attendancePercent(83.333333)).toBe("83.33%");
  });
  it("distinguishes approved leave, excused absence, late, and unmarked days", () => {
    expect(attendanceStatus("PRESENT", true)).toEqual(attendanceStatus("LATE"));
    expect(attendanceStatus("APPROVED_LEAVE").label).toBe("Approved leave");
    expect(attendanceStatus("EXCUSED_ABSENCE").label).toBe("Excused absence");
    expect(attendanceStatus("NOT_REQUIRED").label).toBe("Not required");
    expect(attendanceStatus("NOT_MARKED").label).toBe("Not Marked");
  });
  it("keeps the calendar inside its academic session", () => {
    expect(attendanceRange("2024-04-01", "2025-03-31", "2026-12-02").yearMonth).toBe("2025-03");
    expect(attendanceRange("2024-04-01", "2025-03-31", "2026-12-02", "2024-03").yearMonth).toBe(
      "2024-04",
    );
    expect(attendanceRange("2024-04-01", "2025-03-31", "2026-12-02", "2024-12").yearMonth).toBe(
      "2024-12",
    );
    expect(shiftAttendanceMonth("2024-12", 1)).toBe("2025-01");
    expect(shiftAttendanceMonth("2024-01", -1)).toBe("2023-12");
    expect(attendanceWeekdays("en-IN")[0]).toBe("Sun");
  });
  const record = {
    today: "2024-03-01",
    date: "2024-02-23",
    windowDays: 7,
    archived: false,
    pending: false,
    locked: false,
    status: "ABSENT",
  };
  it("uses the school calendar and inclusive policy boundary even in leap years", () => {
    expect(attendanceCorrectionAllowed(record)).toBe(true);
    expect(attendanceCorrectionAllowed({ ...record, windowDays: 0, date: record.today })).toBe(
      true,
    );
  });
  it.each([
    { date: "2024-02-22" },
    { date: "2024-03-02" },
    { locked: true },
    { archived: true },
    { pending: true },
    { status: "NOT_REQUIRED" },
    { status: "NOT_MARKED" },
  ])("blocks correction for %o", (changes) => {
    expect(attendanceCorrectionAllowed({ ...record, ...changes })).toBe(false);
  });
});
