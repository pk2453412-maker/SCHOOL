import { describe, expect, it } from "vitest";
import type { MobileBootstrapPayload } from "@arclivo/api-client";
import { isRouteAuthorizedForSession } from "@/navigation/route-policy";

function makeBootstrap(overrides: {
  availableRoles?: MobileBootstrapPayload["workspaces"]["availableRoles"];
  roleKeys?: string[];
  permissions?: string[];
  enabledFeatures?: string[];
  operationalRoles?: Partial<MobileBootstrapPayload["workspaces"]["operationalRoles"]>;
}): MobileBootstrapPayload {
  return {
    user: {
      id: "user-1",
      fullName: "QA Integration User",
      email: "qa@arclivo.test",
      initials: "QU",
      twoFactorVerified: true,
      requiresTwoFactor: false,
      sessionId: "sess-1",
      sessionExpiresAt: "2027-01-01T00:00:00.000Z",
    },
    school: {
      id: "sch-1",
      name: "Sunrise Public School",
      shortName: "Sunrise",
      code: "SUN01",
      slug: "sunrise",
      status: "ACTIVE",
      logoUrl: null,
      accentColorHex: "#1d4ed8",
      darkAccentColorHex: "#93c5fd",
      defaultLanguage: "en",
      timezone: "Asia/Kolkata",
      currency: "INR",
    },
    branch: {
      currentBranch: { id: "br-1", name: "Main Campus", code: "MAIN" },
      authorizedBranches: [{ id: "br-1", name: "Main Campus", code: "MAIN" }],
      canSwitchBranch: true,
      canViewAllBranches: true,
    },
    academicSession: {
      currentSession: { id: "ses-1", name: "2026-27", isCurrent: true },
      availableSessions: [{ id: "ses-1", name: "2026-27", isCurrent: true }],
      isHistorical: false,
      isLocked: false,
    },
    workspaces: {
      schools: [
        {
          schoolId: "sch-1",
          schoolName: "Sunrise Public School",
          schoolCode: "SUN01",
          shortName: "Sunrise",
          logoUrl: null,
          membershipId: "mem-1",
          roleNames: overrides.roleKeys ?? [],
          isCurrent: true,
        },
      ],
      availableRoles: overrides.availableRoles ?? ["EMPLOYEE"],
      operationalRoles: {
        librarian: false,
        transport: false,
        hostel: false,
        inventory: false,
        reception: false,
        ...(overrides.operationalRoles ?? {}),
      },
      identities: { student: null, employee: null, children: [] },
      roleKeys: overrides.roleKeys ?? [],
      roleNames: overrides.roleKeys ?? [],
    } as MobileBootstrapPayload["workspaces"],
    capabilities: {
      permissions: overrides.permissions ?? [],
      enabledFeatures: overrides.enabledFeatures ?? [
        "transport",
        "hostel",
        "inventory",
        "examinations",
        "library",
        "hr",
        "finance",
        "admissions",
        "website",
      ],
      activeModuleCount: 9,
      flags: {},
    } as unknown as MobileBootstrapPayload["capabilities"],
    branding: {},
    unreadNotificationCount: 0,
  } as unknown as MobileBootstrapPayload;
}

describe("Phase 27 — Mobile Route Policy & Workspace Isolation", () => {
  it("blocks /(platform) for all school sessions and isolates Student, Parent, Driver, Warden, and Owner shells", () => {
    const schoolOwner = makeBootstrap({
      availableRoles: ["ADMIN"],
      roleKeys: ["SCHOOL_OWNER"],
      permissions: ["school.dashboard.view", "school.billing.view", "school.activity.view"],
    });
    expect(isRouteAuthorizedForSession("/(platform)/admin", schoolOwner, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(owner)", schoolOwner, "ADMIN")).toBe(true);

    const student = makeBootstrap({
      availableRoles: ["STUDENT"],
      roleKeys: ["STUDENT"],
      permissions: ["school.fees.view_own"],
    });
    student.workspaces.identities.student = {
      id: "student-1",
      admissionNumber: "STU-001",
    };
    expect(isRouteAuthorizedForSession("/(student)", student, "STUDENT")).toBe(true);
    expect(isRouteAuthorizedForSession("/(parent)", student, "STUDENT")).toBe(false);
    expect(isRouteAuthorizedForSession("/(teacher)", student, "STUDENT")).toBe(false);
    expect(isRouteAuthorizedForSession("/(admin)", student, "STUDENT")).toBe(false);
    expect(isRouteAuthorizedForSession("/(roles)/driver", student, "STUDENT")).toBe(false);
    expect(isRouteAuthorizedForSession("/(roles)/hostel", student, "STUDENT")).toBe(false);

    const driver = makeBootstrap({
      availableRoles: ["EMPLOYEE"],
      roleKeys: ["TRANSPORT_DRIVER"],
      permissions: ["transport.view", "transport.manage_trips"],
      operationalRoles: { transport: true },
    });
    expect(isRouteAuthorizedForSession("/(roles)/driver", driver, "EMPLOYEE")).toBe(true);
    expect(isRouteAuthorizedForSession("/(transport)", driver, "EMPLOYEE")).toBe(false);
    expect(isRouteAuthorizedForSession("/(roles)/hostel", driver, "EMPLOYEE")).toBe(false);

    const warden = makeBootstrap({
      availableRoles: ["EMPLOYEE"],
      roleKeys: ["HOSTEL_WARDEN"],
      permissions: ["hostel.view", "hostel.mark_attendance"],
      operationalRoles: { hostel: true },
    });
    expect(isRouteAuthorizedForSession("/(roles)/hostel", warden, "EMPLOYEE")).toBe(true);
    expect(isRouteAuthorizedForSession("/(accountant)", warden, "EMPLOYEE")).toBe(false);
  });
});
