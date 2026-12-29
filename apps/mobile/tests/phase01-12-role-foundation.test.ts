import { describe, expect, it } from "vitest";
import type { MobileBootstrapPayload } from "@arclivo/api-client";
import { detectMobilePlatformCapabilities } from "../src/features/workspace/platform-capabilities";
import {
  ALL_12_TARGET_ROLES,
  filterAuthorizedQuickActions,
  isFeatureModuleEnabled,
  resolveNormalizedRoleKeys,
  TARGET_12_ROLE_REGISTRY,
} from "../src/features/workspace/role-registry";
import { homeRouteForRole } from "../src/features/workspace/role-routes";
import { isRouteAuthorizedForSession } from "../src/navigation/route-policy";
import { SCHOOL_ROLE_CAPABILITY_MATRIX } from "../src/permissions/role-capabilities";

function makeBootstrap(input: {
  availableRoles?: MobileBootstrapPayload["workspaces"]["availableRoles"];
  roleKeys?: string[];
  roleNames?: string[];
  permissions?: string[];
  enabledFeatures?: string[];
  operationalRoles?: Partial<MobileBootstrapPayload["workspaces"]["operationalRoles"]>;
}): MobileBootstrapPayload {
  return {
    user: { id: "u1", fullName: "Fictional User", email: "user@sunrise-demo.local", initials: "FU" },
    school: {
      id: "s1",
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
      currentBranch: { id: "b1", name: "Main Campus", code: "MAIN" },
      authorizedBranches: [{ id: "b1", name: "Main Campus", code: "MAIN" }],
      canSwitchBranch: false,
      canViewAllBranches: false,
    },
    academicSession: {
      currentSession: { id: "as1", name: "2026-2027", isCurrent: true },
      availableSessions: [{ id: "as1", name: "2026-2027", isCurrent: true }],
      isHistorical: false,
      isLocked: false,
    },
    workspaces: {
      schools: [],
      availableRoles: input.availableRoles ?? ["ADMIN"],
      roleKeys: input.roleKeys ?? [],
      roleNames: input.roleNames ?? [],
      operationalRoles: {
        librarian: false,
        transport: false,
        hostel: false,
        inventory: false,
        reception: false,
        ...input.operationalRoles,
      },
      identities: { student: null, employee: null, children: [] },
    },
    capabilities: {
      permissions: input.permissions ?? [],
      enabledFeatures: input.enabledFeatures ?? ["mobile-app"],
      mobilePolicy: {
        biometricLockAllowed: true,
        offlineDraftsEnabled: true,
        lowBandwidthDefault: false,
        pushNotificationsEnabled: true,
      },
    },
    unreadNotificationCount: 0,
  } as unknown as MobileBootstrapPayload;
}

describe("School subscription access", () => {
  it("requires a library feature and permission, without changing the teacher's primary workspace", () => {
    const b = makeBootstrap({ roleKeys:["TEACHER"], roleNames:["Librarian"], availableRoles:["TEACHER"], permissions:["library.view"], enabledFeatures:["library","mobile-app"] });
    b.capabilities.planVersion=2;
    expect(homeRouteForRole("TEACHER",b)).toBe("/(teacher)");
    expect(resolveNormalizedRoleKeys(b)).not.toContain("LIBRARIAN");
    const allowed = (route="") => isRouteAuthorizedForSession("/(librarian)"+route,b,"TEACHER");
    expect(allowed()).toBe(true);
    expect(allowed("/book-edit?id=1")).toBe(false);
    b.capabilities.permissions.push("library.manage_books");
    expect(allowed("/book-edit")).toBe(true);
    b.capabilities.enabledFeatures=["mobile-app"];
    expect(allowed()).toBe(false);
    b.capabilities.enabledFeatures=["library"];
    expect(allowed()).toBe(false);
    b.capabilities.enabledFeatures=["library","mobile-app"];
    b.capabilities.permissions=[];
    expect(allowed()).toBe(false);
  });
});

describe("Phase 01 — 12-role mobile workspace foundation", () => {
  it("registers all 12 target roles with Hindi labels, target phases 2-14, and matrix parity", () => {
    expect(ALL_12_TARGET_ROLES).toHaveLength(12);
    for (const spec of ALL_12_TARGET_ROLES) {
      expect(SCHOOL_ROLE_CAPABILITY_MATRIX[spec.roleKey], `Missing matrix key ${spec.roleKey}`).toBeDefined();
      expect(spec.displayNameHi.length).toBeGreaterThan(0);
      expect(spec.landingRoute.startsWith("/(")).toBe(true);
      expect(spec.bottomTabs.length).toBeGreaterThan(0);
      expect(spec.bottomTabs.length).toBeLessThanOrEqual(5);
    }
  });

  it("normalizes role aliases cleanly without expanding privilege", () => {
    expect(resolveNormalizedRoleKeys(makeBootstrap({ roleKeys: ["DRIVER"] }))).toEqual([
      "TRANSPORT_DRIVER",
    ]);
    expect(resolveNormalizedRoleKeys(makeBootstrap({ roleKeys: ["EXAM_CONTROLLER"] }))).toEqual([
      "EXAMINATION_CONTROLLER",
    ]);
    expect(resolveNormalizedRoleKeys(makeBootstrap({ roleKeys: ["FRONT_OFFICE_STAFF"] }))).toEqual([
      "RECEPTIONIST",
    ]);
    expect(resolveNormalizedRoleKeys(makeBootstrap({ roleKeys: ["INVENTORY_CLERK"] }))).toEqual([
      "INVENTORY_MANAGER",
    ]);
  });

  it("routes all 12 roles to dedicated workspaces while keeping SCHOOL_ADMIN & PRINCIPAL intact", () => {
    expect(homeRouteForRole("ADMIN", makeBootstrap({ roleKeys: ["SCHOOL_OWNER"] }))).toBe("/(owner)");
    expect(homeRouteForRole("ADMIN", makeBootstrap({ roleKeys: ["SCHOOL_ADMIN"] }))).toBe("/(admin)");
    expect(homeRouteForRole("ADMIN", makeBootstrap({ roleKeys: ["BRANCH_ADMIN"] }))).toBe("/(branch)");
    expect(homeRouteForRole("ADMIN", makeBootstrap({ roleKeys: ["PRINCIPAL"] }))).toBe("/(principal)");
    expect(homeRouteForRole("ADMIN", makeBootstrap({ roleKeys: ["VICE_PRINCIPAL"] }))).toBe("/(vice-principal)");
    expect(homeRouteForRole("ADMIN", makeBootstrap({ roleKeys: ["ACADEMIC_COORDINATOR"] }))).toBe("/(academic-coordinator)");
    expect(homeRouteForRole("ADMIN", makeBootstrap({ roleKeys: ["RECEPTIONIST"] }))).toBe("/(receptionist)");
    expect(homeRouteForRole("EMPLOYEE", makeBootstrap({ availableRoles: ["EMPLOYEE"], roleKeys: ["TRANSPORT_MANAGER"] }))).toBe("/(transport)");
    expect(homeRouteForRole("EMPLOYEE", makeBootstrap({ availableRoles: ["EMPLOYEE"], roleKeys: ["DRIVER"] }))).toBe("/(roles)/driver");
    expect(homeRouteForRole("EMPLOYEE", makeBootstrap({ availableRoles: ["EMPLOYEE"], roleKeys: ["HOSTEL_WARDEN"] }))).toBe("/(roles)/hostel");
    expect(homeRouteForRole("ADMIN", makeBootstrap({ roleKeys: ["EXAM_CONTROLLER"] }))).toBe("/(roles)/exams");
    expect(homeRouteForRole("EMPLOYEE", makeBootstrap({ availableRoles: ["EMPLOYEE"], roleKeys: ["INVENTORY_MANAGER"] }))).toBe("/(roles)/inventory");
  });

  it("preserves existing 6 workspaces and multi-role precedence", () => {
    expect(homeRouteForRole("STUDENT", makeBootstrap({ availableRoles: ["STUDENT"], roleKeys: ["STUDENT"] }))).toBe("/(student)");
    expect(homeRouteForRole("PARENT", makeBootstrap({ availableRoles: ["PARENT"], roleKeys: ["PARENT"] }))).toBe("/(parent)");
    expect(homeRouteForRole("TEACHER", makeBootstrap({ availableRoles: ["TEACHER"], roleKeys: ["TEACHER"] }))).toBe("/(teacher)");
    expect(homeRouteForRole("ADMIN", makeBootstrap({ roleKeys: ["ACCOUNTANT"] }))).toBe("/(accountant)");
    expect(homeRouteForRole("ADMIN", makeBootstrap({ roleKeys: ["HR_MANAGER"] }))).toBe("/(hr)");
    expect(homeRouteForRole("EMPLOYEE", makeBootstrap({ availableRoles: ["EMPLOYEE"], roleKeys: ["LIBRARIAN"] }))).toBe("/(librarian)");
    expect(homeRouteForRole("ADMIN", makeBootstrap({ roleKeys: ["SCHOOL_ADMIN", "SCHOOL_OWNER"] }))).toBe("/(admin)");
  });

  it("filters quick actions strictly by permissions and enabled feature modules", () => {
    const ownerNoReports = makeBootstrap({
      roleKeys: ["SCHOOL_OWNER"],
      permissions: ["school.finance.dashboard.view", "school.reports.view"],
      enabledFeatures: ["fees"], // advanced-reports disabled!
    });
    expect(isFeatureModuleEnabled(ownerNoReports, "advanced-reports")).toBe(false);
    const actions = filterAuthorizedQuickActions(TARGET_12_ROLE_REGISTRY.SCHOOL_OWNER, ownerNoReports);
    expect(actions.some((a) => a.id === "finance")).toBe(true);
    expect(actions.some((a) => a.id === "reports")).toBe(false);
  });

  it("fails closed for Student/Parent/Teacher and unpermitted operational desks", () => {
    const student = makeBootstrap({ availableRoles: ["STUDENT"], roleKeys: ["STUDENT"] });
    const parent = makeBootstrap({ availableRoles: ["PARENT"], roleKeys: ["PARENT"] });
    const teacher = makeBootstrap({ availableRoles: ["TEACHER"], roleKeys: ["TEACHER"] });
    const bareEmployee = makeBootstrap({ availableRoles: ["EMPLOYEE"], roleKeys: ["EMPLOYEE"] });

    for (const path of [
      "/(roles)/school-owner",
      "/(roles)/branch-admin",
      "/(roles)/transport",
      "/(roles)/driver",
      "/(roles)/hostel",
      "/(roles)/inventory",
      "/(roles)/exams",
      "/(roles)/reception",
    ]) {
      expect(isRouteAuthorizedForSession(path, student, "STUDENT")).toBe(false);
      expect(isRouteAuthorizedForSession(path, parent, "PARENT")).toBe(false);
      expect(isRouteAuthorizedForSession(path, teacher, "TEACHER")).toBe(false);
    }

    expect(isRouteAuthorizedForSession("/(roles)/transport", bareEmployee, "EMPLOYEE")).toBe(false);
    expect(isRouteAuthorizedForSession("/(roles)/hostel", bareEmployee, "EMPLOYEE")).toBe(false);
    expect(isRouteAuthorizedForSession("/(roles)/inventory", bareEmployee, "EMPLOYEE")).toBe(false);
    expect(isRouteAuthorizedForSession("/(roles)/my-workspace", bareEmployee, "EMPLOYEE")).toBe(true);
  });

  it("exposes honest platform capability flags without throwing in non-native runtime", () => {
    const caps = detectMobilePlatformCapabilities();
    expect(["ANDROID_NATIVE_APK", "IPHONE_SAFARI_PWA", "WEB_BROWSER"]).toContain(caps.installMode);
    expect(typeof caps.nativeShare).toBe("boolean");
  });
});
