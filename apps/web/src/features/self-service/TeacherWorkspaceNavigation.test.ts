import { describe, expect, it } from "vitest";
import {
  evaluateERPModuleAccess,
  erpModuleRegistry,
  resolveAuthorizedERPNavigation,
} from "@/features/navigation/erp-module-registry";

describe("teacher workspace navigation", () => {
  it("is registered for teacher roles", () => {
    const teacherModule = erpModuleRegistry.find((item) => item.key === "workspace.teacher");

    expect(teacherModule?.route).toBe("/portal/teacher-workspace");
    expect(
      evaluateERPModuleAccess(teacherModule!, {
        schoolStatus: "ACTIVE",
        permissions: new Set(),
        enabledFeatures: new Set(),
        roleKeys: new Set(["TEACHER"]),
      }).accessible,
    ).toBe(true);
  });

  it("is hidden from non-teacher roles", () => {
    const resolved = resolveAuthorizedERPNavigation({
      schoolStatus: "ACTIVE",
      permissions: new Set(),
      enabledFeatures: new Set(),
      roleKeys: new Set(["SCHOOL_ADMIN"]),
    });
    const hrefs = resolved.sections.flatMap((section) =>
      section.items.map((item) => item.href),
    );

    expect(hrefs).not.toContain("/portal/teacher-workspace");
  });
});
