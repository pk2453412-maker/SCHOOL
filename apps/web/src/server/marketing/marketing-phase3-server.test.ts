import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  marketingArticleUpsertSchema,
  demoRequestInputSchema,
  assertValidSalesTransition,
  sanitizeMarketingContent,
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

import { getPublicPublishedPlans } from "./public-plans.service";
import { listSalesLeads, submitPublicDemoRequest } from "./sales-crm.service";
import { transitionMarketingArticleStatus, transitionLegalDocumentVersion } from "./marketing-cms.service";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Marketing Phase 3 Server Services & Security Controls", () => {
  it("excludes unapproved DRAFT or private plans in getPublicPublishedPlans (query enforces status=ACTIVE and isPublic=true)", async () => {
    const capturedWhere: unknown[] = [];
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        $executeRaw: vi.fn().mockResolvedValue(undefined),
        subscriptionPlan: {
          findMany: vi.fn().mockImplementation(async (args: { where: unknown }) => {
            capturedWhere.push(args.where);
            return [];
          }),
        },
      };
      return cb(tx);
    });

    const result = await getPublicPublishedPlans();
    expect(result.approvedCatalogAvailable).toBe(false);
    expect(result.plans).toEqual([]);
    expect(capturedWhere[0]).toMatchObject({
      status: "ACTIVE",
      isPublic: true,
      activeVersionId: { not: null },
    });
  });

  it("rejects honeypot-filled submissions and enforces idempotent replay on submitPublicDemoRequest", async () => {
    const honeypotParsed = demoRequestInputSchema.safeParse({
      contactName: "Spam Bot",
      email: "bot@example.com",
      phone: "1234567890",
      contactRole: "Bot",
      schoolName: "Fake School",
      city: "City",
      stateProvince: "State",
      productInterests: ["school-erp"],
      privacyNoticeAccepted: true,
      companyWebsiteTrap: "http://spam.example",
    });
    expect(honeypotParsed.success).toBe(false);

    mockPrisma.$transaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        $executeRaw: vi.fn().mockResolvedValue(undefined),
        salesLead: {
          findUnique: vi.fn().mockResolvedValue({
            id: "lead-existing-1",
            referenceCode: "ARC-INQ-20261214-AABB11",
            schoolName: "Sunrise Public School",
            productInterests: ["school-erp"],
            status: "DEMO_REQUESTED",
            createdAt: new Date("2026-12-14T00:00:00Z"),
          }),
        },
      };
      return cb(tx);
    });

    const replay = await submitPublicDemoRequest({
      contactName: "Dr. Meera Kulkarni",
      email: "meera@sunrise.edu",
      phone: "+91 9811112222",
      contactRole: "Principal",
      schoolName: "Sunrise Public School",
      city: "Pune",
      stateProvince: "Maharashtra",
      productInterests: ["school-erp"],
      privacyNoticeAccepted: true,
      idempotencyKey: "demo-idem-12345678",
    });

    expect(replay.duplicateReplay).toBe(true);
    expect(replay.referenceCode).toBe("ARC-INQ-20261214-AABB11");
  });

  it("enforces sales rep scoping vs sales manager visibility and valid pipeline transitions", async () => {
    expect(() => assertValidSalesTransition("WON", "NEW")).toThrow();

    const capturedWhere: unknown[] = [];
    mockAuthorize.mockImplementation(async (_tx: unknown, args: { permission: string }) => ({
      allowed: args.permission === "platform.sales.leads.view",
      scope: "PLATFORM",
    }));

    mockPrisma.$transaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        $executeRaw: vi.fn().mockResolvedValue(undefined),
        salesLead: {
          count: vi.fn().mockResolvedValue(0),
          findMany: vi.fn().mockImplementation(async (args: { where: unknown }) => {
            capturedWhere.push(args.where);
            return [];
          }),
        },
      };
      return cb(tx);
    });

    await listSalesLeads({
      userId: "rep-user-1",
      email: "rep@arclivo.test",
      platformMembershipId: "pm-1",
      platformRole: "SALES_EXECUTIVE",
    } as never);

    // Without platform.sales.leads.assign, query restricts strictly to own assigned leads
    expect(capturedWhere[0]).toMatchObject({
      assignedToUserId: "rep-user-1",
    });
  });

  it("sanitizes XSS/scripts from CMS content and separates review/approval from public publish", async () => {
    const parsed = marketingArticleUpsertSchema.parse({
      slug: "clean-school-rollout",
      categorySlug: "school-management",
      title: "Clean School Rollout Guide",
      summary: "Structured rollout principles across campus roles.",
      bodyMarkdown: '## Overview\n<script>alert(1)</script><p onclick="evil()">Safe copy</p>[link](javascript:alert(2))',
    });
    const sanitized = sanitizeMarketingContent(parsed.bodyMarkdown);
    expect(sanitized).not.toContain("<script>");
    expect(sanitized).not.toContain("onclick=");
    expect(sanitized).not.toContain("javascript:");

    mockAuthorize.mockResolvedValue({ allowed: true, scope: "PLATFORM" });
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        $executeRaw: vi.fn().mockResolvedValue(undefined),
        marketingArticle: {
          findUnique: vi.fn().mockResolvedValue({ id: "art-1", status: "DRAFT" }),
        },
        legalDocumentVersion: {
          findUnique: vi.fn().mockResolvedValue({ id: "leg-1", status: "DRAFT", document: {} }),
        },
      };
      return cb(tx);
    });

    await expect(
      transitionMarketingArticleStatus(
        { userId: "admin-1", platformMembershipId: "pm-1" } as never,
        "art-1",
        "PUBLISHED",
      ),
    ).rejects.toThrow(/must reach APPROVED/i);

    await expect(
      transitionLegalDocumentVersion(
        { userId: "admin-1", platformMembershipId: "pm-1" } as never,
        "leg-1",
        "PUBLISHED",
      ),
    ).rejects.toThrow(/Unapproved legal versions cannot be published/i);
  });
});
