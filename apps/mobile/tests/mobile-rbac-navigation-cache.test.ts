import { describe, expect, it } from "vitest";
import type { MobileBootstrapPayload } from "@arclivo/api-client";
import { translatePortalText } from "@arclivo/portal-core";
import { homeRouteForRole, isPrincipalNavigationProfile } from "@/features/workspace/role-routes";
import { isRouteAuthorizedForSession } from "@/navigation/route-policy";
import {
  evaluateMobileCapabilities,
  SCHOOL_ROLE_CAPABILITY_MATRIX,
  type SchoolRoleKey,
} from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

function makeBootstrap(overrides?: Partial<MobileBootstrapPayload>): MobileBootstrapPayload {
  return {
    user: {
      id: "u-1",
      fullName: "Demo User",
      email: "user@sunrise-demo.local",
      initials: "DU",
      twoFactorVerified: false,
      requiresTwoFactor: false,
      sessionId: "s-1",
      sessionExpiresAt: new Date(Date.now() + 60_000).toISOString(),
    },
    school: {
      id: "11111111-1111-4111-8111-111111111108",
      name: "Sunrise Public School",
      shortName: "Sunrise",
      code: "SPS-DEMO-001",
      slug: "sunrise-demo",
      status: "ACTIVE",
      logoUrl: null,
      accentColorHex: "#4F46E5",
      darkAccentColorHex: "#818CF8",
      defaultLanguage: "en",
      timezone: "Asia/Kolkata",
      currency: "INR",
    },
    branch: {
      currentBranch: { id: "b-1", name: "Main Campus", code: "MAIN" },
      authorizedBranches: [{ id: "b-1", name: "Main Campus", code: "MAIN" }],
      canSwitchBranch: false,
      canViewAllBranches: false,
    },
    academicSession: {
      currentSession: { id: "sess-1", name: "2026-2027", isCurrent: true },
      availableSessions: [{ id: "sess-1", name: "2026-2027", isCurrent: true }],
      isHistorical: false,
      isLocked: false,
    },
    workspaces: {
      schools: [],
      availableRoles: ["STUDENT"],
      operationalRoles: {
        librarian: false,
        transport: false,
        hostel: false,
        inventory: false,
        reception: false,
      },
      identities: {
        student: { id: "stu-1", admissionNumber: "SPS-STU-001", className: "Grade 8", sectionName: "A" },
        employee: null,
        children: [],
      },
      roleNames: ["Student"],
    },
    capabilities: {
      permissions: ["homework.view", "attendance.view", "results.view"],
      enabledFeatures: ["student-management", "homework", "attendance", "mobile-app"],
      mobilePolicy: {
        biometricLockAllowed: true,
        offlineDraftsEnabled: true,
        lowBandwidthDefault: false,
        pushNotificationsEnabled: true,
      },
    },
    unreadNotificationCount: 0,
    ...overrides,
  };
}

describe("mobile RBAC capability matrix, route guards, cache epochs, and localization", () => {
  it("defines capabilities for all 26 school roles and excludes platform admin roles", () => {
    const keys = Object.keys(SCHOOL_ROLE_CAPABILITY_MATRIX) as SchoolRoleKey[];
    expect(keys).toHaveLength(26);
    expect(keys).not.toContain("SUPER_ADMIN");
    expect(keys).not.toContain("PLATFORM_ADMIN");
    for (const k of keys) {
      const def = SCHOOL_ROLE_CAPABILITY_MATRIX[k];
      expect(def.authorizedDashboard.startsWith("/(")).toBe(true);
      expect(def.authorizedModules.length).toBeGreaterThan(0);
    }
  });

  it("gates admin routes strictly by active role, permissions, and enabled features", () => {
    const studentBoot = makeBootstrap();
    expect(isRouteAuthorizedForSession("/(student)", studentBoot, "STUDENT")).toBe(true);
    expect(isRouteAuthorizedForSession("/(admin)", studentBoot, "STUDENT")).toBe(false);
    expect(isRouteAuthorizedForSession("/(admin)/people", studentBoot, "STUDENT")).toBe(false);
    expect(isRouteAuthorizedForSession("/(teacher)", studentBoot, "STUDENT")).toBe(false);

    // Librarian with operationalRoles.librarian enabled can access operations desk only
    const librarianBoot = makeBootstrap({
      workspaces: {
        ...makeBootstrap().workspaces,
        availableRoles: ["EMPLOYEE"],
        operationalRoles: {
          librarian: true,
          transport: false,
          hostel: false,
          inventory: false,
          reception: false,
        },
      },
      capabilities: {
        ...makeBootstrap().capabilities,
        permissions: ["library.issue", "school.dashboard.view"],
      },
    });
    expect(isRouteAuthorizedForSession("/(employee)", librarianBoot, "EMPLOYEE")).toBe(true);
    expect(isRouteAuthorizedForSession("/(admin)/operations", librarianBoot, "EMPLOYEE")).toBe(true);
    expect(isRouteAuthorizedForSession("/(shared)/operations?desk=librarian", librarianBoot, "EMPLOYEE")).toBe(true);
    expect(isRouteAuthorizedForSession("/(shared)/operations?desk=librarian", studentBoot, "STUDENT")).toBe(false);
    expect(isRouteAuthorizedForSession("/(admin)/reports", librarianBoot, "EMPLOYEE")).toBe(false);

    // School Admin missing advanced-reports feature entitlement is blocked from reports route
    const adminNoReportsBoot = makeBootstrap({
      workspaces: {
        ...makeBootstrap().workspaces,
        availableRoles: ["ADMIN"],
      },
      capabilities: {
        ...makeBootstrap().capabilities,
        permissions: ["students.view", "school.reports.view", "leave.approve"],
        enabledFeatures: ["student-management", "mobile-app"], // advanced-reports disabled!
      },
    });
    const caps = evaluateMobileCapabilities(adminNoReportsBoot);
    expect(caps.canViewStudents).toBe(true);
    expect(caps.canViewReports).toBe(false);
    expect(isRouteAuthorizedForSession("/(admin)/people", adminNoReportsBoot, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(admin)/reports", adminNoReportsBoot, "ADMIN")).toBe(false);

    // Unauthenticated session only allows invitation activation
    expect(isRouteAuthorizedForSession("/(shared)/settings", null, null)).toBe(false);
    expect(isRouteAuthorizedForSession("/(auth)/activate", null, null)).toBe(true);
  });

  it("fails closed for unknown Admin and Principal routes", () => {
    const schoolAdmin = makeBootstrap({
      workspaces: {
        ...makeBootstrap().workspaces,
        availableRoles: ["ADMIN"],
        roleKeys: ["SCHOOL_ADMIN"],
        roleNames: ["School Admin"],
      },
      capabilities: {
        ...makeBootstrap().capabilities,
        permissions: ["students.view", "leave.view", "school.reports.view"],
      },
    });
    expect(isRouteAuthorizedForSession("/(admin)", schoolAdmin, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(admin)/people", schoolAdmin, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(admin)/not-registered", schoolAdmin, "ADMIN")).toBe(false);

    const principal = makeBootstrap({
      workspaces: {
        ...makeBootstrap().workspaces,
        availableRoles: ["ADMIN"],
        roleKeys: ["PRINCIPAL"],
        roleNames: ["Principal"],
      },
      capabilities: {
        ...makeBootstrap().capabilities,
        permissions: ["classes.view"],
      },
    });
    expect(isRouteAuthorizedForSession("/(principal)/academics", principal, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(principal)/not-registered", principal, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(admin)/not-registered", principal, "ADMIN")).toBe(false);
  });

  it("increments workspaceEpoch across role switches, child switches, and session reset to isolate caches", () => {
    useAuthStore.getState().resetAll({ preserveSelectedSchool: false });
    const parentBoot = makeBootstrap({
      workspaces: {
        ...makeBootstrap().workspaces,
        availableRoles: ["PARENT", "TEACHER"],
        identities: {
          student: null,
          employee: { id: "e-1", employeeCode: "EMP-1", designation: "Teacher", department: "Math" },
          children: [
            {
              id: "child-1",
              fullName: "Aarav Sharma",
              admissionNumber: "SPS-1",
              can_access_academics: true,
              can_access_fees: true,
              can_receive_notices: true,
              is_primary: true,
            },
            {
              id: "child-2",
              fullName: "Ananya Sharma",
              admissionNumber: "SPS-2",
              can_access_academics: true,
              can_access_fees: false,
              can_receive_notices: true,
              is_primary: false,
            },
          ],
        },
      },
    });
    useAuthStore.getState().setBootstrap(parentBoot);
    // Lowest-privilege / first listed role chosen cleanly
    expect(useAuthStore.getState().activeRole).toBe("PARENT");
    const epoch1 = useAuthStore.getState().workspaceEpoch;

    useAuthStore.getState().setSelectedChildId("child-2");
    const epoch2 = useAuthStore.getState().workspaceEpoch;
    expect(epoch2).toBeGreaterThan(epoch1);

    useAuthStore.getState().setActiveRole("TEACHER");
    const epoch3 = useAuthStore.getState().workspaceEpoch;
    expect(epoch3).toBeGreaterThan(epoch2);

    // Unauthorized role elevation must be ignored cleanly
    useAuthStore.getState().setActiveRole("ADMIN");
    expect(useAuthStore.getState().activeRole).toBe("TEACHER");
  });

  it("translates auth errors, network states, and admin navigation consistently in English and Hindi", () => {
    const keys = [
      "No internet connection.",
      "Couldn't connect. Try again.",
      "Session expired. Sign in again.",
      "You don't have access.",
      "Students",
      "Employees",
      "Pending Approvals",
      "Saved Reports",
      "Developer Diagnostics",
      "Overview",
      "People",
      "Approvals",
      "Reports",
      "More",
    ];
    for (const k of keys) {
      expect(translatePortalText("en", k)).toBe(k);
      const hi = translatePortalText("hi", k);
      expect(hi).toBeTruthy();
      expect(hi).not.toBe(k);
    }
  });

  it("separates Principal navigation profile, capability flags, and financial restrictions cleanly", () => {
    const principalBoot = makeBootstrap({
      workspaces: {
        ...makeBootstrap().workspaces,
        availableRoles: ["EMPLOYEE", "ADMIN"],
        roleKeys: ["PRINCIPAL"],
        roleNames: ["Principal"],
      },
      capabilities: {
        permissions: [
          "school.dashboard.view",
          "students.view",
          "hr.employees.view",
          "classes.view",
          "subjects.view",
          "academics.assign_teachers",
          "timetable.view",
          "timetable.manage_substitutions",
          "attendance.view",
          "attendance.approve",
          "leave.view",
          "leave.approve",
          "examinations.view",
          "school.reports.view",
          "school.reports.execute",
        ],
        enabledFeatures: ["attendance", "timetable", "examinations", "advanced-reports"],
        mobilePolicy: {
          biometricLockAllowed: true,
          offlineDraftsEnabled: true,
          lowBandwidthDefault: false,
          pushNotificationsEnabled: true,
        },
      },
    });

    expect(isPrincipalNavigationProfile(principalBoot)).toBe(true);
    expect(homeRouteForRole("ADMIN", principalBoot)).toBe("/(principal)");
    expect(homeRouteForRole("EMPLOYEE", principalBoot)).toBe("/(employee)");

    const principalCaps = evaluateMobileCapabilities(principalBoot);
    expect(principalCaps.canViewAcademics).toBe(true);
    expect(principalCaps.canManageSubstitutes).toBe(true);
    expect(principalCaps.canViewFinanceDashboard).toBe(false);
    expect(principalCaps.canCollectFees).toBe(false);
    expect(principalCaps.canViewPayrollReports).toBe(false);

    expect(isRouteAuthorizedForSession("/(principal)", principalBoot, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(admin)", principalBoot, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(leadership)/academics/timetable", principalBoot, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(leadership)/finance", principalBoot, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(leadership)/finance/collect", principalBoot, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(platform)/overview", principalBoot, "ADMIN")).toBe(false);
  });

  it("translates Phase 3 leadership, academics, finance, and operations strings in Hindi", () => {
    const keys = [
      "Principal",
      "Academics",
      "Fee Collection",
      "Collect Fee",
      "Substitutes",
      "Teacher Workload",
      "Admission Intake",
      "Classes & Sections",
      "Academic session",
      "Help & Support",
    ];
    for (const k of keys) {
      const hi = translatePortalText("hi", k);
      expect(hi).toBeTruthy();
      expect(hi).not.toBe(k);
    }
  });
});
