import { describe, expect, it } from "vitest";
import type { MobileBootstrapPayload } from "@arclivo/api-client";
import { isRouteAuthorizedForSession } from "@/navigation/route-policy";

function makeBootstrap(input: {
  permissions: string[];
  availableRoles?: MobileBootstrapPayload["workspaces"]["availableRoles"];
  roleKeys?: string[];
  roleNames?: string[];
  enabledFeatures?: string[];
  operationalRoles?: Partial<MobileBootstrapPayload["workspaces"]["operationalRoles"]>;
}): MobileBootstrapPayload {
  return {
    user: {
      id: "u-1",
      fullName: "Fictional User",
      email: "user@sunrise-demo.local",
      initials: "FU",
      twoFactorVerified: true,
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
      availableRoles: input.availableRoles ?? ["ADMIN"],
      operationalRoles: {
        librarian: false,
        transport: false,
        hostel: false,
        inventory: false,
        reception: false,
        ...input.operationalRoles,
      },
      identities: { student: null, employee: null, children: [] },
      roleKeys: input.roleKeys,
      roleNames: input.roleNames,
    },
    capabilities: {
      permissions: input.permissions,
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

describe("Phase 6 department route authorization", () => {
  it("allows HR and payroll screens only with their permission keys", () => {
    const hr = makeBootstrap({
      permissions: ["hr.reports.view", "hr.onboarding.manage", "hr.recruitment.view", "payroll.view"],
    });
    expect(isRouteAuthorizedForSession("/(leadership)/hr", hr, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(leadership)/hr-onboarding", hr, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(leadership)/hr-recruitment", hr, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(leadership)/payroll", hr, "ADMIN")).toBe(true);

    const websiteOnly = makeBootstrap({
      permissions: ["school.website.view"],
      roleKeys: ["WEBSITE_MANAGER"],
      roleNames: ["Website Manager"],
    });
    expect(isRouteAuthorizedForSession("/(leadership)/website", websiteOnly, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(leadership)/hr", websiteOnly, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(leadership)/payroll", websiteOnly, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(leadership)/finance/reports", websiteOnly, "ADMIN")).toBe(false);
  });

  it("scopes finance reports and admission enquiries to their permissions", () => {
    const accountant = makeBootstrap({
      permissions: ["school.finance.reports.view", "school.fees.collect"],
      enabledFeatures: ["fees", "advanced-reports", "mobile-app"],
    });
    expect(isRouteAuthorizedForSession("/(leadership)/finance/reports", accountant, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(leadership)/admissions/enquiries", accountant, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(leadership)/hr-recruitment", accountant, "ADMIN")).toBe(false);

    const admissions = makeBootstrap({
      permissions: ["school.admission_enquiries.view", "school.admission_enquiries.manage"],
    });
    expect(isRouteAuthorizedForSession("/(leadership)/admissions/enquiries", admissions, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(leadership)/finance/reports", admissions, "ADMIN")).toBe(false);
  });

  it("keeps operational employees inside campus operations and blocks admin departments", () => {
    const librarian = makeBootstrap({
      availableRoles: ["EMPLOYEE"],
      permissions: ["library.issue", "library.return"],
      operationalRoles: { librarian: true },
    });
    expect(isRouteAuthorizedForSession("/(shared)/operations?desk=librarian", librarian, "EMPLOYEE")).toBe(true);
    expect(isRouteAuthorizedForSession("/(leadership)/hr-recruitment", librarian, "EMPLOYEE")).toBe(false);
    expect(isRouteAuthorizedForSession("/(leadership)/website", librarian, "EMPLOYEE")).toBe(false);
    expect(isRouteAuthorizedForSession("/(admin)/people", librarian, "EMPLOYEE")).toBe(false);
  });
});
