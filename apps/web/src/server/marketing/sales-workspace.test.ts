import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  filterNavigationByPermissions,
  getPermissionDefinition,
  getRoleTemplate,
} from "@arclivo/permissions";
import { partnerNavigation } from "@/features/platform/platform-navigation";
import {
  assertSafeSalesDemoSeedEnvironment,
  buildSalesDemoFixtures,
} from "../../../../../packages/database/prisma/seed-sales-demo-lib";
import {
  assertValidDemoTransition,
  assertValidProspectTransition,
  assertValidSalesOnboardingTransition,
  assertValidSalesTransition,
  sanitizeSalesText,
} from "./marketing-schemas";

const { mockPrisma, mockAuthorize } = vi.hoisted(() => ({
  mockPrisma: {
    $transaction: vi.fn(),
  },
  mockAuthorize: vi.fn(),
}));

vi.mock("@arclivo/database/client", () => ({
  getPrismaClient: () => mockPrisma,
}));

vi.mock("@arclivo/database/audit", () => ({
  writePlatformAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@arclivo/database/tenant", () => ({
  withPlatformTransaction: vi.fn(
    async (
      _client: unknown,
      _ctx: unknown,
      operation: (tx: Record<string, unknown>) => Promise<unknown>,
    ) => mockPrisma.$transaction(operation),
  ),
}));

vi.mock("@arclivo/permissions/server", () => ({
  authorizePlatformPermissionInTransaction: mockAuthorize,
}));

import {
  assignSalesLead,
  createSalesLead,
  getSalesLeadDetail,
  listSalesLeads,
  updateSalesLeadWorkflow,
} from "./sales-crm.service";
import {
  convertLeadToProspect,
  createSalesDemo,
  createSalesFollowUp,
  createSalesOnboarding,
  getSalesAnalyticsReport,
  getSalesDashboardData,
  getSalesDemoDetail,
  getSalesOnboardingDetail,
  getSalesProspectDetail,
  listSalesDemos,
  listSalesFollowUps,
  listSalesOnboardings,
  listSalesProspects,
  updateSalesDemo,
  updateSalesFollowUp,
  updateSalesOnboarding,
  updateSalesProspect,
} from "./sales-workspace.service";

const EXEC_A_ID = "11111111-1111-4111-8111-111111111001";
const EXEC_B_ID = "11111111-1111-4111-8111-111111111002";
const LEAD_B_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
const LEAD_A_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const PROSPECT_B_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2";
const DEMO_B_ID = "cccccccc-cccc-4ccc-8ccc-ccccccccccc2";
const TASK_B_ID = "dddddddd-dddd-4ddd-8ddd-ddddddddddd2";
const ONB_B_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2";
const ONB_A_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1";

const EXEC_A_ACTOR = {
  userId: EXEC_A_ID,
  email: "sales-exec-a@arclivo.local",
  platformMembershipId: "22222222-2222-4222-8222-222222221001",
  platformRole: "SALES_EXECUTIVE",
} as never;

function mockSalesExecutivePermissions(extraAllowed: string[] = []) {
  const role = getRoleTemplate("SALES_EXECUTIVE");
  const granted = new Set<string>([
    ...(role?.permissions.map((p) => p.permissionKey) ?? []),
    ...extraAllowed,
  ]);
  mockAuthorize.mockImplementation(async (_tx: unknown, args: { permission: string }) => ({
    allowed: granted.has(args.permission),
    scope: "PLATFORM",
  }));
}

beforeEach(() => {
  vi.clearAllMocks();
  mockSalesExecutivePermissions();
});

describe("Sales Partner Permission Matrix & Navigation", () => {
  it("grants only authorized sales capabilities and excludes privileged platform operations", () => {
    const role = getRoleTemplate("SALES_EXECUTIVE");
    expect(role).toBeDefined();
    const keys = new Set(role!.permissions.map((p) => p.permissionKey));

    expect(keys.has("platform.sales.leads.view")).toBe(true);
    expect(keys.has("platform.sales.leads.manage")).toBe(true);
    expect(keys.has("platform.sales.view_prospects")).toBe(true);
    expect(keys.has("platform.sales.manage_prospects")).toBe(true);
    expect(keys.has("platform.sales.book_demos")).toBe(true);
    expect(keys.has("platform.sales.manage_onboarding")).toBe(true);
    expect(keys.has("platform.sales.analytics.view")).toBe(true);

    // Strictly forbidden capabilities
    expect(keys.has("platform.sales.leads.assign")).toBe(false);
    expect(keys.has("platform.schools.create")).toBe(false);
    expect(keys.has("platform.schools.view")).toBe(false);
    expect(keys.has("platform.billing.view")).toBe(false);
    expect(keys.has("platform.domains.view")).toBe(false);
    expect(keys.has("platform.roles.view")).toBe(false);
    expect(keys.has("platform.system.health")).toBe(false);
    expect(keys.has("platform.mobile_apps.manage_signing")).toBe(false);

    // Registry marks prospect and onboarding permissions as IMPLEMENTED
    for (const key of [
      "platform.sales.view_prospects",
      "platform.sales.manage_prospects",
      "platform.sales.manage_onboarding",
    ]) {
      const def = getPermissionDefinition(key);
      expect(def?.status).toBe("IMPLEMENTED");
    }
  });

  it("renders only Sales Partner workspace routes without platform admin sections", () => {
    const role = getRoleTemplate("SALES_EXECUTIVE")!;
    const keys = role.permissions.map((p) => p.permissionKey);
    const filtered = filterNavigationByPermissions(partnerNavigation, new Set(keys));

    expect(filtered.map((s) => s.id)).toEqual(["overview","schools","money","performance","resources"]);
    expect(filtered.flatMap(section=>section.items.map(i=>i.href)).sort()).toEqual([
      "/partner/pipeline",
      "/partner/disputes",
      "/partner/dashboard",
      "/partner/leads",
      "/partner/prospects",
      "/partner/follow-ups",
      "/partner/demos",
      "/partner/onboarding",
      "/partner/analytics",
      "/partner/schools",
      "/partner/wallet",
      "/partner/commissions",
      "/partner/transactions",
      "/partner/renewals",
      "/partner/statements",
      "/partner/bonuses",
      "/partner/school-earnings",
      "/partner/withdrawals",
      "/partner/payment-methods",
      "/partner/commission-calculator",
      "/partner/referrals",
      "/partner/notifications",
      "/partner/targets",
      "/partner/id-card",
      "/partner/toolkit",
      "/partner/training",
      "/partner/support",
    ].sort());
  });
});

describe("Cross-Executive Assignment Scope Isolation", () => {
  it("scopes dashboard, list queries, and analytics strictly to assignedToUserId", async () => {
    const capturedWheres: unknown[] = [];
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
      const recordWhere = (args: { where?: unknown }) => {
        capturedWheres.push(args?.where);
      };
      const tx = {
        $queryRaw: vi.fn().mockResolvedValue([]),
        salesLead: {
          groupBy: vi.fn(async (a: { where?: unknown }) => {
            recordWhere(a);
            return [];
          }),
          findMany: vi.fn(async (a: { where?: unknown }) => {
            recordWhere(a);
            return [];
          }),
          count: vi.fn(async (a: { where?: unknown }) => {
            recordWhere(a);
            return 0;
          }),
        },
        salesProspect: {
          count: vi.fn(async (a: { where?: unknown }) => {
            recordWhere(a);
            return 0;
          }),
          findMany: vi.fn(async (a: { where?: unknown }) => {
            recordWhere(a);
            return [];
          }),
          groupBy: vi.fn(async (a: { where?: unknown }) => {
            recordWhere(a);
            return [];
          }),
        },
        salesDemoRequest: {
          groupBy: vi.fn(async (a: { where?: unknown }) => {
            recordWhere(a);
            return [];
          }),
          findMany: vi.fn(async (a: { where?: unknown }) => {
            recordWhere(a);
            return [];
          }),
          count: vi.fn(async (a: { where?: unknown }) => {
            recordWhere(a);
            return 0;
          }),
        },
        salesFollowUpTask: {
          count: vi.fn(async (a: { where?: unknown }) => {
            recordWhere(a);
            return 0;
          }),
          findMany: vi.fn(async (a: { where?: unknown }) => {
            recordWhere(a);
            return [];
          }),
          groupBy: vi.fn(async (a: { where?: unknown }) => {
            recordWhere(a);
            return [];
          }),
        },
        salesSchoolOnboarding: {
          count: vi.fn(async (a: { where?: unknown }) => {
            recordWhere(a);
            return 0;
          }),
          findMany: vi.fn(async (a: { where?: unknown }) => {
            recordWhere(a);
            return [];
          }),
        },
        salesLeadActivity: {
          findMany: vi.fn(async (a: { where?: unknown }) => {
            recordWhere(a);
            return [];
          }),
        },
      };
      return cb(tx);
    });

    await getSalesDashboardData(EXEC_A_ACTOR);
    await listSalesLeads(EXEC_A_ACTOR, { status: "QUALIFIED" });
    await listSalesProspects(EXEC_A_ACTOR, {});
    await listSalesDemos(EXEC_A_ACTOR, {});
    await listSalesFollowUps(EXEC_A_ACTOR, {});
    await listSalesOnboardings(EXEC_A_ACTOR, {});
    await getSalesAnalyticsReport(EXEC_A_ACTOR, { preset: "30d" });

    expect(capturedWheres.length).toBeGreaterThan(10);
    const directAssignedChecks = capturedWheres.filter(
      (w) =>
        w &&
        typeof w === "object" &&
        "assignedToUserId" in (w as Record<string, unknown>),
    );
    expect(directAssignedChecks.length).toBeGreaterThan(10);
    for (const w of directAssignedChecks) {
      expect((w as { assignedToUserId: string }).assignedToUserId).toBe(EXEC_A_ID);
    }
  });

  it("forbids Executive A from viewing or mutating any Executive B records", async () => {
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        $queryRaw: vi.fn().mockResolvedValue([]),
        salesLead: {
          findUnique: vi.fn().mockResolvedValue({
            id: LEAD_B_ID,
            assignedToUserId: EXEC_B_ID,
            status: "QUALIFIED",
            prospect: null,
            onboarding: null,
          }),
        },
        salesProspect: {
          findUnique: vi.fn().mockResolvedValue({
            id: PROSPECT_B_ID,
            leadId: LEAD_B_ID,
            assignedToUserId: EXEC_B_ID,
            stage: "QUALIFIED",
            lead: { assignedToUserId: EXEC_B_ID, status: "QUALIFIED" },
          }),
        },
        salesDemoRequest: {
          findUnique: vi.fn().mockResolvedValue({
            id: DEMO_B_ID,
            leadId: LEAD_B_ID,
            assignedToUserId: EXEC_B_ID,
            status: "PENDING_CONFIRMATION",
            lead: { assignedToUserId: EXEC_B_ID, status: "DEMO_REQUESTED" },
            prospect: null,
          }),
        },
        salesFollowUpTask: {
          findUnique: vi.fn().mockResolvedValue({
            id: TASK_B_ID,
            leadId: LEAD_B_ID,
            assignedToUserId: EXEC_B_ID,
            dueAt: new Date(),
            status: "PENDING",
            lead: { id: LEAD_B_ID, assignedToUserId: EXEC_B_ID },
          }),
        },
        salesSchoolOnboarding: {
          findUnique: vi.fn().mockResolvedValue({
            id: ONB_B_ID,
            leadId: LEAD_B_ID,
            assignedToUserId: EXEC_B_ID,
            stage: "SCHOOL_INFO_COLLECTED",
          }),
        },
      };
      return cb(tx);
    });

    await expect(getSalesLeadDetail(EXEC_A_ACTOR, LEAD_B_ID)).rejects.toMatchObject({ status: 403 });
    await expect(
      updateSalesLeadWorkflow(EXEC_A_ACTOR, LEAD_B_ID, { status: "CONTACTED" }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      assignSalesLead(EXEC_A_ACTOR, LEAD_B_ID, { assignedToUserId: EXEC_A_ID }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(convertLeadToProspect(EXEC_A_ACTOR, LEAD_B_ID, {})).rejects.toMatchObject({
      status: 403,
    });
    await expect(getSalesProspectDetail(EXEC_A_ACTOR, PROSPECT_B_ID)).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      updateSalesProspect(EXEC_A_ACTOR, PROSPECT_B_ID, { stage: "PROPOSAL_SENT" }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(getSalesDemoDetail(EXEC_A_ACTOR, DEMO_B_ID)).rejects.toMatchObject({ status: 403 });
    await expect(
      createSalesDemo(EXEC_A_ACTOR, {
        leadId: LEAD_B_ID,
        demoType: "PLATFORM_WALKTHROUGH",
      }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      updateSalesDemo(EXEC_A_ACTOR, DEMO_B_ID, { status: "CONFIRMED", confirmedAt: new Date().toISOString() }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      createSalesFollowUp(EXEC_A_ACTOR, {
        leadId: LEAD_B_ID,
        title: "Unauthorized task",
        dueAt: new Date(Date.now() + 3600_000).toISOString(),
      }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      updateSalesFollowUp(EXEC_A_ACTOR, TASK_B_ID, { status: "COMPLETED" }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(getSalesOnboardingDetail(EXEC_A_ACTOR, ONB_B_ID)).rejects.toMatchObject({
      status: 403,
    });
    await expect(createSalesOnboarding(EXEC_A_ACTOR, { leadId: LEAD_B_ID })).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      updateSalesOnboarding(EXEC_A_ACTOR, ONB_B_ID, { stage: "ADMINISTRATIVE_REVIEW" }),
    ).rejects.toMatchObject({ status: 403 });
  });
});

describe("State Transitions, Lead Creation, Conversion & Onboarding Boundary", () => {
  it("forces own assignment on createSalesLead and rejects duplicate active school+email", async () => {
    const createLead = vi.fn(async (args: { data: Record<string, unknown> }) => ({ id: LEAD_A_ID, ...args.data }));
    mockPrisma.$transaction.mockImplementationOnce(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        $queryRaw: vi.fn().mockResolvedValue([]),
        salesLead: {
          findFirst: vi.fn().mockResolvedValue(null),
          create: createLead,
        },
        salesLeadActivity: { create: vi.fn().mockResolvedValue({}) },
      };
      return cb(tx);
    });

    await createSalesLead(EXEC_A_ACTOR, {
      contactName: "Principal Demo <script>alert(1)</script>",
      email: "principal@demo-school.example",
      phone: "+91 9000012345",
      contactRole: "Principal",
      schoolName: "Cedar Demo School",
      city: "Jaipur",
      stateProvince: "Rajasthan",
      productInterests: ["school-erp"],
    });

    const createdData = createLead.mock.calls[0]?.[0].data;
    expect(createdData?.assignedToUserId).toBe(EXEC_A_ID);
    expect(String(createdData?.contactName)).not.toContain("<script>");

    mockPrisma.$transaction.mockImplementationOnce(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        $queryRaw: vi.fn().mockResolvedValue([]),
        salesLead: {
          findFirst: vi.fn().mockResolvedValue({
            id: LEAD_A_ID,
            referenceCode: "ARC-INQ-1",
            status: "CONTACTED",
          }),
        },
      };
      return cb(tx);
    });

    await expect(
      createSalesLead(EXEC_A_ACTOR, {
        contactName: "Principal Demo",
        email: "principal@demo-school.example",
        phone: "+91 9000012345",
        contactRole: "Principal",
        schoolName: "Cedar Demo School",
        city: "Jaipur",
        stateProvince: "Rajasthan",
        productInterests: ["school-erp"],
      }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("validates pipeline, demo, prospect, and onboarding transitions and blocks operational stages for Sales Executives", async () => {
    expect(() => assertValidSalesTransition("WON", "NEW")).toThrow();
    expect(() => assertValidProspectTransition("WON", "QUALIFIED")).toThrow();
    expect(() => assertValidDemoTransition("CANCELLED", "CONFIRMED")).toThrow();
    expect(() =>
      assertValidSalesOnboardingTransition("REQUIREMENTS_RECORDED", "IMPLEMENTATION_COMPLETED", false),
    ).toThrow(/Platform Operations/i);
    expect(() =>
      assertValidSalesOnboardingTransition("REQUIREMENTS_RECORDED", "SCHOOL_INFO_COLLECTED", false),
    ).not.toThrow();

    mockPrisma.$transaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        salesSchoolOnboarding: {
          findUnique: vi.fn().mockResolvedValue({
            id: ONB_A_ID,
            leadId: LEAD_A_ID,
            prospectId: PROSPECT_B_ID,
            assignedToUserId: EXEC_A_ID,
            stage: "PROVISIONING_PENDING",
            requirementsJson: {},
            checklistJson: {},
          }),
        },
      };
      return cb(tx);
    });

    await expect(
      updateSalesOnboarding(EXEC_A_ACTOR, ONB_A_ID, { stage: "SCHOOL_CONFIGURATION" }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("prevents duplicate prospect conversion and converts cleanly in a single transaction", async () => {
    mockPrisma.$transaction.mockImplementationOnce(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        salesLead: {
          findUnique: vi.fn().mockResolvedValue({
            id: LEAD_A_ID,
            assignedToUserId: EXEC_A_ID,
            status: "QUALIFIED",
            prospect: { id: "already-exists" },
          }),
        },
      };
      return cb(tx);
    });

    await expect(convertLeadToProspect(EXEC_A_ACTOR, LEAD_A_ID, {})).rejects.toMatchObject({
      status: 409,
    });
  });
});

describe("Analytics Zero-Denominator Math, XSS Sanitization & Dev-Only Seed Protection", () => {
  it("handles empty datasets cleanly without NaN and computes accurate rates/durations when populated", async () => {
    mockPrisma.$transaction.mockImplementationOnce(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        salesLead: {
          findMany: vi.fn().mockResolvedValue([]),
          groupBy: vi.fn().mockResolvedValue([]),
        },
        salesProspect: { count: vi.fn().mockResolvedValue(0) },
        salesDemoRequest: { groupBy: vi.fn().mockResolvedValue([]) },
        salesFollowUpTask: {
          groupBy: vi.fn().mockResolvedValue([]),
          count: vi.fn().mockResolvedValue(0),
        },
        salesLeadActivity: { findMany: vi.fn().mockResolvedValue([]) },
      };
      return cb(tx);
    });

    const emptyReport = await getSalesAnalyticsReport(EXEC_A_ACTOR, { preset: "7d" });
    expect(emptyReport.summary.assignedLeads).toBe(0);
    expect(emptyReport.summary.conversionRatePct).toBe(0);
    expect(emptyReport.summary.followUpCompletionRatePct).toBe(0);
    expect(emptyReport.summary.demoCompletionRatePct).toBe(0);
    expect(emptyReport.summary.avgHoursToContact).toBeNull();
    expect(emptyReport.summary.avgDaysToQualify).toBeNull();

    const t0 = new Date("2026-12-01T00:00:00.000Z");
    const tContact = new Date("2026-12-01T06:00:00.000Z"); // +6h
    const tQualify = new Date("2026-12-03T00:00:00.000Z"); // +2d
    mockPrisma.$transaction.mockImplementationOnce(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        salesLead: {
          findMany: vi.fn().mockResolvedValue([
            { id: "l1", status: "WON", createdAt: t0 },
            { id: "l2", status: "QUALIFIED", createdAt: t0 },
          ]),
          groupBy: vi
            .fn()
            .mockResolvedValueOnce([
              { status: "WON", _count: { _all: 1 } },
              { status: "QUALIFIED", _count: { _all: 1 } },
            ])
            .mockResolvedValueOnce([{ leadSource: "website_demo_form", _count: { _all: 2 } }])
            .mockResolvedValueOnce([{ leadSource: "website_demo_form", _count: { _all: 2 } }]),
        },
        salesProspect: { count: vi.fn().mockResolvedValue(2) },
        salesDemoRequest: {
          groupBy: vi.fn().mockResolvedValue([
            { status: "COMPLETED", _count: { _all: 1 } },
            { status: "CONFIRMED", _count: { _all: 1 } },
          ]),
        },
        salesFollowUpTask: {
          groupBy: vi.fn().mockResolvedValue([
            { status: "COMPLETED", _count: { _all: 3 } },
            { status: "PENDING", _count: { _all: 1 } },
          ]),
          count: vi.fn().mockResolvedValue(1),
        },
        salesLeadActivity: {
          findMany: vi
            .fn()
            .mockResolvedValueOnce([{ leadId: "l1", createdAt: tContact, lead: { createdAt: t0 } }])
            .mockResolvedValueOnce([{ leadId: "l1", createdAt: tQualify, lead: { createdAt: t0 } }]),
        },
      };
      return cb(tx);
    });

    const populatedReport = await getSalesAnalyticsReport(EXEC_A_ACTOR, { preset: "30d" });
    expect(populatedReport.summary.conversionRatePct).toBe(50);
    expect(populatedReport.summary.followUpCompletionRatePct).toBe(75);
    expect(populatedReport.summary.demoCompletionRatePct).toBe(50);
    expect(populatedReport.summary.avgHoursToContact).toBe(6);
    expect(populatedReport.summary.avgDaysToQualify).toBe(2);
  });

  it("strips dangerous XSS vectors and rejects malformed UUIDs", async () => {
    const clean = sanitizeSalesText(
      `<img src=x onerror=alert(1)><script>evil()</script>javascript:alert(2) Safe note`,
    );
    expect(clean).not.toContain("<script>");
    expect(clean).not.toContain("onerror=");
    expect(clean).not.toContain("javascript:");
    await expect(getSalesLeadDetail(EXEC_A_ACTOR, "not-a-uuid")).rejects.toMatchObject({
      status: 400,
    });
  });

  it("strictly guards sales demo fixture seeding in production, missing opt-in, and remote DB hosts", () => {
    expect(() =>
      assertSafeSalesDemoSeedEnvironment({
        nodeEnv: "production",
        allowDevelopmentSeed: "true",
        databaseUrl: "postgresql://user:pass@127.0.0.1:55432/arclivo_school",
      }),
    ).toThrow(/prohibited/i);

    expect(() =>
      assertSafeSalesDemoSeedEnvironment({
        nodeEnv: "development",
        allowDevelopmentSeed: "false",
        databaseUrl: "postgresql://user:pass@127.0.0.1:55432/arclivo_school",
      }),
    ).toThrow(/ALLOW_DEVELOPMENT_SEED/i);

    expect(() =>
      assertSafeSalesDemoSeedEnvironment({
        nodeEnv: "development",
        allowDevelopmentSeed: "true",
        databaseUrl: "postgresql://user:pass@db.production.example.com:5432/arclivo_school",
      }),
    ).toThrow(/loopback|production/i);

    expect(() =>
      assertSafeSalesDemoSeedEnvironment({
        nodeEnv: "development",
        allowDevelopmentSeed: "true",
        databaseUrl: "postgresql://user:pass@127.0.0.1:55432/arclivo_school",
      }),
    ).not.toThrow();

    const fixtures = buildSalesDemoFixtures();
    expect(fixtures).toHaveLength(48);
    expect(fixtures.filter((f) => f.execKey === "A")).toHaveLength(26);
    expect(fixtures.filter((f) => f.execKey === "B")).toHaveLength(22);
    expect(fixtures.filter((f) => f.prospectStage !== null)).toHaveLength(22);
    expect(fixtures.filter((f) => f.demoSpec !== null)).toHaveLength(12);
    expect(fixtures.reduce((n, f) => n + f.followUpSpecs.length, 0)).toBe(25);
    expect(fixtures.filter((f) => f.onboardingSpec !== null)).toHaveLength(5);
  });
});

describe("Partner daily queue and offline replay", () => {
  it("counts every matching task, separates cancellations and paginates the requested bucket", async () => {
    const findMany = vi.fn().mockResolvedValue([{ id:TASK_B_ID, status:"CANCELLED" }]);
    const count = vi.fn(async ({where}) => where.AND.status === "CANCELLED" ? 251 : 0);
    mockPrisma.$transaction.mockImplementationOnce(cb=>cb({salesFollowUpTask:{count,findMany}}));
    const data = await listSalesFollowUps(EXEC_A_ACTOR,{bucket:"cancelled",page:8});
    expect(data.counts).toMatchObject({completed:0,cancelled:251});
    expect(data.groups.cancelled).toHaveLength(1);
    expect(data.groups.completed).toHaveLength(0);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      skip:240,take:30,where:{assignedToUserId:EXEC_A_ID,lead:{assignedToUserId:EXEC_A_ID},AND:{status:"CANCELLED"}},
    }));
  });

  it.each([[EXEC_A_ID,EXEC_B_ID],[EXEC_B_ID,EXEC_A_ID]])("rejects stale assignment when only one owner matches",async (task,lead)=>{
    const update = vi.fn();
    mockPrisma.$transaction.mockImplementationOnce(cb=>cb({salesFollowUpTask:{update,
      findUnique:vi.fn().mockResolvedValue({assignedToUserId:task,lead:{assignedToUserId:lead},status:"PENDING"})}}));
    await expect(updateSalesFollowUp(EXEC_A_ACTOR,TASK_B_ID,{status:"COMPLETED"})).rejects.toMatchObject({status:403});
    expect(update).not.toHaveBeenCalled();
  });

  it("rejects offline drafts after an account switch and replays a previously submitted lead only for its owner",async()=>{
    const lead = {schoolName:"River Academy",city:"Pune",phone:"9876543210",assignedToUserId:EXEC_A_ID};
    const input = {schoolName:lead.schoolName,city:lead.city,phone:lead.phone,draftId:LEAD_A_ID};
    const create = vi.fn();
    mockPrisma.$transaction.mockImplementation(cb=>cb({$queryRaw:vi.fn(),salesLead:{create,findUnique:vi.fn().mockResolvedValue(lead)}}));
    await expect(createSalesLead(EXEC_A_ACTOR,{...input,draftOwner:EXEC_B_ID})).rejects.toMatchObject({status:403});
    expect(await createSalesLead(EXEC_A_ACTOR,{...input,draftOwner:EXEC_A_ID})).toEqual(lead);
    expect(create).not.toHaveBeenCalled();
  });
});
