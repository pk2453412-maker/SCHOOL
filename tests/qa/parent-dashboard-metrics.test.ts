import { describe, expect, it } from "vitest";
import {
  resolveParentDashboardSection,
  type ParentDashboardSection,
} from "../../apps/web/src/server/mobile/parent-dashboard-metrics";

describe("Parent dashboard section availability", () => {
  it("uses a safe fallback and reports the section when its request fails", async () => {
    const unavailable = new Set<ParentDashboardSection>();
    const result = await resolveParentDashboardSection(
      Promise.reject(new Error("database unavailable")),
      "fees",
      unavailable,
      null,
    );

    expect(result).toBeNull();
    expect([...unavailable]).toEqual(["fees"]);
  });

  it("preserves successful empty data without marking it unavailable", async () => {
    const unavailable = new Set<ParentDashboardSection>();
    await expect(
      resolveParentDashboardSection(Promise.resolve([]), "homework", unavailable, []),
    ).resolves.toEqual([]);
    expect(unavailable.size).toBe(0);
  });

  it("collects failures from multiple independent dashboard sections", async () => {
    const unavailable = new Set<ParentDashboardSection>();
    const [attendance, notices] = await Promise.all([
      resolveParentDashboardSection(
        Promise.reject(new Error("attendance unavailable")),
        "attendance",
        unavailable,
        null,
      ),
      resolveParentDashboardSection(
        Promise.reject(new Error("notices unavailable")),
        "announcements",
        unavailable,
        [],
      ),
    ]);

    expect(attendance).toBeNull();
    expect(notices).toEqual([]);
    expect([...unavailable].sort()).toEqual(["announcements", "attendance"]);
  });
});
