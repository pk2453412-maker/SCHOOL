import { describe, expect, it } from "vitest";
import { parentSchedule } from "./parent-overview";
import { pendingStudentWork } from "./student-work";

const periods = Array.from({ length: 9 }, (_, n) => ({
  id: n + 1,
  isBreak: n === 1,
  isCancelled: n === 2,
  isCurrentPeriod: false,
  startMinute: 480 + n * 40,
  endMinute: 520 + n * 40,
}));

describe("Parent overview", () => {
  it("skips breaks and cancellations when choosing the next lesson", () => {
    const day = parentSchedule(periods, 530);
    expect(day.label).toBe("Next Class");
    expect(day.focus?.id).toBe(4);
    expect(day.periods).toBe(7);
    expect(day.refreshAfterMs).toBe(70 * 60_000);
  });

  it("keeps late-day classes visible even after the sixth period", () => {
    const day = parentSchedule(
      periods.map((p) => ({ ...p, isCurrentPeriod: p.id === 8 })),
      768,
    );
    expect(day.label).toBe("In session");
    expect(day.visible.map((p) => p.id)).toEqual([8, 9]);
  });

  it("distinguishes a finished school day from a day without teaching periods", () => {
    expect(parentSchedule(periods, 840).label).toBe("Classes finished for today");
    expect(parentSchedule(periods.slice(1, 3), 840).periods).toBe(0);
    expect(parentSchedule([], 540).focus).toBeUndefined();
  });

  it("counts corrections but excludes submitted and excused assignments in school time", () => {
    const items = ["SUBMITTED", "EXCUSED", "RESUBMISSION_REQUIRED", "GRADED", ""].map((status) => ({
      dueAt: "2026-07-16T19:00:00Z",
      submissions: status ? [{ status }] : [],
    }));
    const pending = pendingStudentWork(items, "2026-07-17", "Asia/Kolkata");
    expect(pending.map(({ state }) => state)).toEqual(["RETURNED", "DUE_TODAY"]);
  });
});
