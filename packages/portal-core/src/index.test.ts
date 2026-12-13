import { describe, expect, it } from "vitest";
import {
  availablePortalWorkspaces,
  formatPortalCurrency,
  formatPortalDate,
  mobileTabNavigation,
  resolveAvailableMobileWorkspaces,
  resolvePortalCapabilities,
  translatePortalText,
} from "./index";

describe("self-service workspace capabilities", () => {
  it("lists only identity-linked workspaces", () => {
    expect(
      availablePortalWorkspaces({ student: false, parent: true, teacher: true, employee: false }),
    ).toEqual(["PARENT", "TEACHER"]);
  });

  it("rejects a workspace without a verified identity link", () => {
    expect(() =>
      resolvePortalCapabilities(
        { userId: "u", schoolId: "s", membershipId: "m", workspace: "PARENT" },
        { student: true, parent: false, teacher: false, employee: false },
      ),
    ).toThrow(/not linked/);
  });

  it("does not grant finance capabilities in a student workspace", () => {
    const context = resolvePortalCapabilities(
      { userId: "u", schoolId: "s", membershipId: "m", workspace: "STUDENT" },
      { student: true, parent: false, teacher: false, employee: false },
    );
    expect(context.capabilities).not.toContain("fees.linked");
    expect(context.capabilities).toContain("results.published.self");
  });

  it("defines 5 primary tabs per mobile workspace including ADMIN", () => {
    for (const kind of ["STUDENT", "PARENT", "TEACHER", "EMPLOYEE", "ADMIN"] as const) {
      expect(mobileTabNavigation[kind]).toHaveLength(5);
    }
    expect(resolveAvailableMobileWorkspaces(["TEACHER", "EMPLOYEE"], true)).toEqual([
      "TEACHER",
      "EMPLOYEE",
      "ADMIN",
    ]);
  });

  it("formats localization, currency, and dates for English and Hindi", () => {
    expect(translatePortalText("hi", "Homework")).toBe("गृहकार्य");
    expect(translatePortalText("en", "Homework")).toBe("Homework");
    expect(formatPortalCurrency(1250, "INR", "en")).toContain("1,250");
    expect(formatPortalDate("2026-12-13", "en")).toContain("2026");
  });
});
