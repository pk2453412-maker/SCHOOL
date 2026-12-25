import { describe, expect, it } from "vitest";
import type { MobileBootstrapPayload } from "@arclivo/api-client";
import {
  formatIsoTimeInTimeZone,
  formatLeaveDays,
  getIsoCalendarDateInTimeZone,
} from "../src/features/hr/hr-api";
import { HR_HINDI } from "../src/features/hr/hr-locale";
import { homeRouteForRole, isHrBootstrap } from "../src/features/workspace/role-routes";
import { isRouteAuthorizedForSession } from "../src/navigation/route-policy";

function makeBootstrap(overrides: {
  availableRoles?: MobileBootstrapPayload["workspaces"]["availableRoles"];
  roleKeys?: string[];
  roleNames?: string[];
  permissions?: string[];
}): MobileBootstrapPayload {
  return {
    user: { id: "u1", email: "hr@sunrise-demo.local", fullName: "Neha HR", phone: null },
    school: {
      id: "s1",
      code: "SPS-DEMO-001",
      name: "Sunrise Public School",
      shortName: "Sunrise",
      currency: "INR",
      timezone: "Asia/Kolkata",
      defaultLanguage: "en",
    },
    branch: { currentBranch: { id: "b1", name: "Main Campus" }, authorizedBranches: [] },
    academicSession: { currentSession: { id: "as1", name: "2026-27" }, availableSessions: [] },
    workspaces: {
      availableRoles: overrides.availableRoles ?? ["ADMIN", "EMPLOYEE"],
      roleKeys: overrides.roleKeys ?? [],
      roleNames: overrides.roleNames ?? [],
      operationalRoles: {
        librarian: false,
        transport: false,
        hostel: false,
        inventory: false,
        reception: false,
      },
      identities: { student: null, employee: null, children: [] },
      schools: [],
    },
    capabilities: {
      permissions: overrides.permissions ?? ["hr.view", "hr.reports.view", "employees.view"],
      enabledFeatures: ["hrms", "attendance", "leave", "payroll"],
      mobilePolicy: {
        offlineDraftsEnabled: true,
        biometricLockAllowed: true,
      },
    },
  } as unknown as MobileBootstrapPayload;
}

describe("HR mobile workspace routing & helpers (Phase 1)", () => {
  it("routes HR-only profiles to /(hr) for both ADMIN and EMPLOYEE roles", () => {
    const hrAdmin = makeBootstrap({ roleKeys: ["HR_MANAGER"], roleNames: ["HR Manager"] });
    expect(isHrBootstrap(hrAdmin)).toBe(true);
    expect(homeRouteForRole("ADMIN", hrAdmin)).toBe("/(hr)");
    expect(homeRouteForRole("EMPLOYEE", hrAdmin)).toBe("/(hr)");
    expect(isRouteAuthorizedForSession("/(hr)", hrAdmin, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(hr)/employees", hrAdmin, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(hr)/attendance", hrAdmin, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(hr)/approvals", hrAdmin, "ADMIN")).toBe(true);
  });

  it("preserves /(admin), /(principal), /(accountant), and /(librarian) routing", () => {
    const admin = makeBootstrap({ roleKeys: ["SCHOOL_ADMIN"], roleNames: ["School Admin"] });
    const multiRole = makeBootstrap({
      roleKeys: ["SCHOOL_ADMIN", "HR_MANAGER"],
      roleNames: ["School Admin", "HR Manager"],
    });
    const principal = makeBootstrap({ roleKeys: ["PRINCIPAL"], roleNames: ["Principal"] });
    const accountant = makeBootstrap({ roleKeys: ["ACCOUNTANT"], roleNames: ["Accountant"] });
    const librarian = makeBootstrap({
      availableRoles: ["EMPLOYEE"],
      roleKeys: ["LIBRARIAN"],
      roleNames: ["Librarian"],
      permissions: [],
    });

    expect(isHrBootstrap(admin)).toBe(false);
    expect(isHrBootstrap(multiRole)).toBe(false);
    expect(homeRouteForRole("ADMIN", admin)).toBe("/(admin)");
    expect(homeRouteForRole("ADMIN", multiRole)).toBe("/(admin)");
    expect(homeRouteForRole("ADMIN", principal)).toBe("/(principal)");
    expect(homeRouteForRole("ADMIN", accountant)).toBe("/(accountant)");
    expect(homeRouteForRole("EMPLOYEE", librarian)).toBe("/(librarian)");
  });

  it("blocks Student, Parent, and Teacher from /(hr)", () => {
    const student = makeBootstrap({ availableRoles: ["STUDENT"], roleKeys: ["STUDENT"], permissions: [] });
    const parent = makeBootstrap({ availableRoles: ["PARENT"], roleKeys: ["PARENT"], permissions: [] });
    const teacher = makeBootstrap({ availableRoles: ["TEACHER"], roleKeys: ["TEACHER"], permissions: [] });
    expect(isRouteAuthorizedForSession("/(hr)", student, "STUDENT")).toBe(false);
    expect(isRouteAuthorizedForSession("/(hr)", parent, "PARENT")).toBe(false);
    expect(isRouteAuthorizedForSession("/(hr)", teacher, "TEACHER")).toBe(false);
  });

  it("formats leave duration hundredths cleanly", () => {
    expect(formatLeaveDays(100)).toBe("1d");
    expect(formatLeaveDays(250)).toBe("2.5d");
    expect(formatLeaveDays(50)).toBe("0.5d");
    expect(formatLeaveDays(null)).toBe("—");
  });

  it("uses the school's calendar date when UTC and local dates differ", () => {
    const instant = new Date("2026-12-24T19:00:00.000Z");

    expect(getIsoCalendarDateInTimeZone(instant, "Asia/Kolkata")).toBe("2026-12-25");
    expect(getIsoCalendarDateInTimeZone(instant, "UTC")).toBe("2026-12-24");
  });

  it("formats attendance timestamps in the school's timezone", () => {
    expect(formatIsoTimeInTimeZone("2026-12-25T03:12:00.000Z", "Asia/Kolkata")).toBe("08:42");
    expect(formatIsoTimeInTimeZone("08:42:59", "Asia/Kolkata")).toBe("08:42");
    expect(formatIsoTimeInTimeZone("not-a-time", "Asia/Kolkata")).toBeNull();
  });

  it("provides Hindi translations for all HR tabs and core modules", () => {
    for (const key of [
      "Home",
      "Employees",
      "Attendance",
      "Approvals",
      "More",
      "Total Staff",
      "Present Today",
      "Pending Approvals",
      "Add Employee",
      "Departments & Designations",
      "Shift Management",
      "Leave Management",
      "HR Reports & Analytics",
      "Page",
      "of",
    ]) {
      expect(HR_HINDI[key], `Missing Hindi label for ${key}`).toBeTruthy();
    }
  });
});
