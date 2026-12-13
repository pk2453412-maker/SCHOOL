import { describe, expect, it } from "vitest";
import { __setMockTx } from "./db-mock";
import { executeGlobalErpSearch } from "@/server/search/search.service";
import {
  switchSchoolSessionPreference,
  toggleFavoriteNavigationModule,
  type ResolvedSchoolWorkspaceReady,
} from "@/server/workspace/workspace.service";
import type { VerifiedSchoolActor } from "@arclivo/permissions/server";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111101";
const BRANCH_1 = "22222222-2222-4222-8222-222222222201";
const USER_ID = "33333333-3333-4333-8333-333333333301";
const MEM_ID = "44444444-4444-4444-8444-444444444401";
const SESS_OLD = "55555555-5555-4555-8555-555555555501";

function makeWorkspace(perms: string[]): ResolvedSchoolWorkspaceReady {
  return {
    status: "READY",
    context: {
      userId: USER_ID,
      schoolId: SCHOOL_ID,
      branchId: BRANCH_1,
      branchScopeMode: "SINGLE_BRANCH",
      authorizedBranchIds: [BRANCH_1],
      academicSessionId: null,
      membershipId: MEM_ID,
      roleIds: ["r1"],
      roleKeys: ["BRANCH_ADMIN"],
      roleNames: ["Branch Admin"],
      permissions: perms,
      schoolWidePermissions: [],
      enabledFeatures: ["website-builder"],
      timezone: "UTC",
      locale: "en",
      currency: "INR",
      schoolStatus: "ACTIVE",
      hasSchoolWideAccess: false,
      policyVersion: 1,
    },
    user: {
      id: USER_ID,
      fullName: "Test Branch Admin",
      email: "branch@school.test",
      initials: "TB",
      membershipType: "SCHOOL_EMPLOYEE",
      membershipStatus: "ACTIVE",
      twoFactorVerified: true,
      requiresTwoFactor: false,
    },
    branding: {
      schoolId: SCHOOL_ID,
      schoolName: "Sunrise Public School",
      shortName: "Sunrise",
      schoolCode: "SUN",
      schoolSlug: "sunrise",
      schoolStatus: "ACTIVE",
      monogram: "SP",
      logoAssetId: null,
      logoUrl: null,
      tagline: null,
      boardAffiliation: null,
      mediumOfInstruction: null,
      websiteUrl: null,
    },
    currentBranch: {
      id: BRANCH_1,
      code: "B1",
      name: "Main Campus",
      isPrimary: true,
      city: null,
      stateProvince: null,
      countryCode: null,
      timezone: "UTC",
    },
    authorizedBranches: [
      { id: BRANCH_1, code: "B1", name: "Main Campus", isPrimary: true, city: null, stateProvince: null, countryCode: null, timezone: "UTC" },
    ],
    canSwitchBranch: false,
    canViewAllBranches: false,
    currentSession: null,
    availableSessions: [],
    canViewHistoricalSessions: false,
    isHistoricalSessionViewing: false,
    isLockedSessionViewing: false,
    availableWorkspaces: [],
    navigationSections: [],
    favoriteModuleKeys: [],
    recentPaths: [],
    sidebarCollapsed: false,
    unreadNotificationCount: 0,
    subscriptionSummary: { planName: null, planKey: null, status: null, renewsAt: null },
    noAuthorizedBranch: false,
  };
}

describe("Phase 16 Server Authorization & Privacy Guards", () => {
  it("blocks sensitive credential searches and never exposes unauthorized invoices/users to a limited role", async () => {
    let queriedBilling = false;
    let queriedUsers = false;

    __setMockTx({
      billingInvoice: {
        findMany: async () => {
          queriedBilling = true;
          return [];
        },
      },
      schoolMembership: {
        findMany: async () => {
          queriedUsers = true;
          return [];
        },
      },
      $queryRaw: async () => [
        {
          id: "app-1",
          reference_number: "APP-2026-0001",
          student_name: "Aarav Sharma",
          applying_class: "Grade 5",
          status: "SUBMITTED",
        },
      ],
    });

    const limitedWs = makeWorkspace([
      "school.search.use",
      "school.dashboard.view",
      "school.admission_applications.view",
    ]);

    const blocked = await executeGlobalErpSearch({
      workspace: limitedWs,
      query: "admin password token",
      bypassRateLimit: true,
    });
    expect(blocked.sensitiveQueryBlocked).toBe(true);
    expect(blocked.totalCount).toBe(0);

    const searchRes = await executeGlobalErpSearch({
      workspace: limitedWs,
      query: "Aarav",
      bypassRateLimit: true,
    });
    expect(queriedBilling).toBe(false);
    expect(queriedUsers).toBe(false);
    expect(searchRes.groups.some((g) => g.category === "admissions")).toBe(true);
    expect(searchRes.groups.some((g) => g.category === "billing")).toBe(false);
  });

  it("rejects switching to an archived/historical session without view_historical_sessions and rejects favoriting planned modules", async () => {
    const actor: VerifiedSchoolActor = {
      userId: USER_ID,
      schoolId: SCHOOL_ID,
      membershipId: MEM_ID,
      branchMembershipId: null,
      twoFactorVerifiedAt: new Date(),
    };

    __setMockTx({
      academicSession: {
        findFirst: async () => ({
          id: SESS_OLD,
          schoolId: SCHOOL_ID,
          code: "2022-23",
          name: "Old Session",
          startDate: new Date("2022-04-01"),
          endDate: new Date("2023-03-31"),
          isCurrent: false,
          isLocked: true,
          status: "ARCHIVED",
        }),
      },
    });

    await expect(switchSchoolSessionPreference(actor, SESS_OLD)).rejects.toThrow(
      /not permitted/i,
    );

    await expect(
      toggleFavoriteNavigationModule(actor, "hr.payroll"),
    ).rejects.toThrow(/available ERP modules/i);
  });
});
