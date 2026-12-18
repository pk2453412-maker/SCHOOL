import { describe, expect, it } from "vitest";
import { nextQaScheduleOccurrence, stableQaScheduleOccurrenceKey, validateQaSchedule } from "./schedule-registry";

describe("QA schedule registry", () => {
  it("validates a supported daily schedule and computes its local next run", () => {
    const result = validateQaSchedule("0 2 * * *", "Asia/Kolkata");
    expect(result.cronExpression).toBe("0 2 * * *");
    expect(result.timezone).toBe("Asia/Kolkata");
    expect(result.nextRunAt).toBeInstanceOf(Date);
  });

  it("rejects malformed fields, invalid time zones, and schedules with no weekly occurrence", () => {
    expect(() => validateQaSchedule("61 2 * * *", "UTC")).toThrow();
    expect(() => validateQaSchedule("0,,15 2 * * *", "UTC")).toThrow();
    expect(() => validateQaSchedule("0 2 * *", "UTC")).toThrow();
    expect(() => validateQaSchedule("0 2 31 2 *", "UTC")).toThrow();
    expect(() => validateQaSchedule("0 2 * * *", "Not/AZone")).toThrow();
  });

  it("creates deterministic UUID-shaped schedule occurrence keys", () => {
    const one = stableQaScheduleOccurrenceKey("schedule", "occurrence-1");
    expect(one).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(stableQaScheduleOccurrenceKey("schedule", "occurrence-1")).toBe(one);
    expect(stableQaScheduleOccurrenceKey("schedule", "occurrence-2")).not.toBe(one);
  });

  it("returns an occurrence after the supplied timestamp", () => {
    const now = new Date("2026-12-18T01:30:00.000Z");
    const next = nextQaScheduleOccurrence("0 2 * * *", "UTC", now);
    expect(next?.toISOString()).toBe("2026-12-18T02:00:00.000Z");
  });

  it("supports stepped numeric cron fields through the remaining range", () => {
    const next = nextQaScheduleOccurrence("5/15 * * * *", "UTC", new Date("2026-12-18T01:05:00.000Z"));
    expect(next?.toISOString()).toBe("2026-12-18T01:20:00.000Z");
  });
});
