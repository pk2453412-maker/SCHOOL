// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getPermissionDefinition,
} from "../../packages/permissions/src/index";
import { evaluateAuthorization } from "../../packages/permissions/src/engine/policy-evaluator";
import {
  defaultRoleTemplates,
  platformAdminRoleKey,
  salesPartnerRoleKey,
} from "../../packages/permissions/src/registry/role-registry";

const state = vi.hoisted(() => ({
  actor: {
    userId: "00000000-0000-4000-8000-000000000001",
    platformMembershipId: "00000000-0000-4000-8000-000000000010",
    twoFactorVerifiedAt: new Date(),
  } as {
    userId: string;
    platformMembershipId: string | null;
    twoFactorVerifiedAt: Date | null;
  } | null,
  allowedPermissions: new Set<string>(),
  throwAuthError: false,
  aggregateCalled: false,
  billingForbidden: false,
  reportingForbidden: false,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/server/authorization-context", () => ({
  getVerifiedPlatformActor: async () => state.actor,
}));

const dbMock = vi.hoisted(() => {
  const tx = {
    platformMembership: {
      findFirst: vi.fn(async () =>
        state.actor?.platformMembershipId
          ? { id: state.actor.platformMembershipId, status: "ACTIVE" }
          : null,
      ),
    },
    school: { count: vi.fn(async () => 4) },
    communicationProviderAccount: { groupBy: vi.fn(async () => []) },
    outboundMessage: { groupBy: vi.fn(async () => []) },
    providerWebhookEvent: { count: vi.fn(async () => 0) },
    $queryRaw: vi.fn(async () => []),
    analyticsUsageRecord: {
      aggregate: vi.fn(async () => {
        state.aggregateCalled = true;
        return {
          _sum: {
            queriesExecuted: 12,
            reportsExported: 3,
            scheduledRuns: 2,
            activeDashboards: 5,
            exportBytesTotal: 2048n,
          },
          _count: { schoolId: 2 },
        };
      }),
    },
    schoolSubscription: {
      groupBy: vi.fn(async () => [{ status: "ACTIVE", _count: { id: 3 } }]),
    },
  };
  return {
    getPrismaClient: () => ({
      ...tx,
      $transaction: async <T,>(fn: (client: typeof tx) => Promise<T>) => fn(tx),
      $queryRaw: vi.fn(async () => []),
      analyticsUsageRecord: {
        aggregate: vi.fn(async () => {
          state.aggregateCalled = true;
          throw new Error("Raw un-scoped analytics query must not bypass platform transaction.");
        }),
      },
      schoolSubscription: {
        groupBy: vi.fn(async () => {
          throw new Error("Raw un-scoped subscription query must not bypass platform transaction.");
        }),
      },
    }),
    withPlatformTransaction: async <T,>(
      _prisma: unknown,
      _ctx: unknown,
      fn: (client: typeof tx) => Promise<T>,
    ) => fn(tx),
  };
});

vi.mock("@arclivo/database/client", () => {
  const enumsProxy = new Proxy(
    {},
    {
      get: (_target, enumName: string) =>
        new Proxy(
          {},
          {
            get: (_inner, key: string) => `${enumName}.${key}`,
          },
        ),
    },
  );
  return {
    $Enums: enumsProxy,
    getPrismaClient: dbMock.getPrismaClient,
    Prisma: {},
  };
});
vi.mock("../../packages/database/src/client", () => {
  const enumsProxy = new Proxy(
    {},
    {
      get: (_target, enumName: string) =>
        new Proxy(
          {},
          {
            get: (_inner, key: string) => `${enumName}.${key}`,
          },
        ),
    },
  );
  return {
    $Enums: enumsProxy,
    getPrismaClient: dbMock.getPrismaClient,
    Prisma: {},
  };
});
vi.mock("@arclivo/database/tenant", () => ({
  withPlatformTransaction: dbMock.withPlatformTransaction,
  withTenantTransaction: vi.fn(),
}));
vi.mock("../../packages/database/src/tenant", () => ({
  withPlatformTransaction: dbMock.withPlatformTransaction,
  withTenantTransaction: vi.fn(),
}));
const auditMock = vi.hoisted(() => ({
  writeAuditEvent: vi.fn(),
  writePlatformAuditEvent: vi.fn(),
}));
vi.mock("@arclivo/database/audit", () => auditMock);
vi.mock("../../packages/database/src/audit/audit-service", () => auditMock);
const permissionsServerMock = vi.hoisted(() => ({
  authorizePlatformPermissionInTransaction: vi.fn(
    async (_tx: unknown, input: { permission: string }) => {
      if (state.throwAuthError) {
        throw new Error("Permission store connection lost");
      }
      const allowed = state.allowedPermissions.has(input.permission);
      return {
        allowed,
        scope: allowed ? "PLATFORM" : undefined,
        reason: allowed ? undefined : "missing_permission",
      };
    },
  ),
  authorizePlatformPermission: vi.fn(async () => ({ allowed: false })),
  authorizeSchoolPermissionInTransaction: vi.fn(async () => ({ allowed: false })),
  getEffectiveSchoolAuthorizationSummaryInTransaction: vi.fn(async () => ({ grants: [] })),
}));
vi.mock("@arclivo/permissions/server", () => permissionsServerMock);
vi.mock("../../packages/permissions/src/server/index", () => permissionsServerMock);
vi.mock("../../packages/permissions/src/server/platform-authorization.service", () => permissionsServerMock);
vi.mock("@/server/platform/platform-billing.service", () => {
  class PlatformBillingError extends Error {
    constructor(
      message: string,
      readonly status: number,
      readonly code: string,
    ) {
      super(message);
    }
  }
  return {
    PlatformBillingError,
    getPlatformBillingAnalytics: vi.fn(async () => {
      if (state.billingForbidden) {
        throw new PlatformBillingError("Billing permission denied.", 403, "FORBIDDEN");
      }
      return {
        subscriptions: [{ status: "ACTIVE", count: 3 }],
        invoices: [],
        payments: [],
        refunds: [],
        recurringRevenue: { mrr: [], arr: [], definition: "MRR/ARR" },
      };
    }),
  };
});
vi.mock("@/server/automation/workflow-runtime.service", () => ({
  getPlatformAutomationOverview: vi.fn(async () => {
    if (state.reportingForbidden) {
      const { PlatformReportingError } = await import(
        "@/server/platform/platform-reporting.service"
      );
      throw new PlatformReportingError("This company workspace action is not authorized.", "FORBIDDEN");
    }
    return { queueName: "arclivo-automation", schoolsCount: 3 };
  }),
}));
vi.mock("@/server/platform/platform-reporting.service", () => {
  class PlatformReportingError extends Error {
    readonly status: number;
    constructor(message: string, code: "FORBIDDEN" | "INVALID_INPUT" | "REPORTING_UNAVAILABLE") {
      super(message);
      this.status = code === "FORBIDDEN" ? 403 : code === "INVALID_INPUT" ? 400 : 503;
    }
  }
  return { PlatformReportingError };
});

import { GET as getAnalyticsRoute } from "@/app/api/v1/platform/analytics/route";
import { GET as getAutomationRoute } from "@/app/api/v1/platform/automation/route";
import { getPlatformCommunicationOverview } from "@/server/communication/inbox-announcements.service";

describe("Phase 26 — Platform Admin Backend, Security & Tenant Separation", () => {
  beforeEach(() => {
    state.actor = {
      userId: "00000000-0000-4000-8000-000000000001",
      platformMembershipId: "00000000-0000-4000-8000-000000000010",
      twoFactorVerifiedAt: new Date(),
    };
    state.allowedPermissions = new Set();
    state.throwAuthError = false;
    state.aggregateCalled = false;
    state.billingForbidden = false;
    state.reportingForbidden = false;
  });

  it("enforces strict role boundaries between Admin, Sales Partner, and School Admin/Owner", () => {
    const admin = defaultRoleTemplates.find((r) => r.key === platformAdminRoleKey)!;
    const partner = defaultRoleTemplates.find((r) => r.key === salesPartnerRoleKey)!;
    const schoolAdmin = defaultRoleTemplates.find((r) => r.key === "SCHOOL_ADMIN")!;
    const schoolOwner = defaultRoleTemplates.find((r) => r.key === "SCHOOL_OWNER")!;

    expect(admin.context).toBe("PLATFORM");
    expect(admin.requiresTwoFactor).toBe(true);
    expect(admin.delegationRestricted).toBe(true);

    const partnerPerms = new Set(partner.permissions.map((p) => p.permissionKey));
    expect(partner.context).toBe("PLATFORM");
    expect(partnerPerms.has("platform.sales.leads.view")).toBe(true);
    expect(partnerPerms.has("platform.schools.create")).toBe(false);
    expect(partnerPerms.has("platform.schools.suspend")).toBe(false);
    expect(partnerPerms.has("platform.billing.manage")).toBe(false);
    expect(partnerPerms.has("platform.billing.invoices.view")).toBe(false);
    expect(partnerPerms.has("platform.roles.assign")).toBe(false);
    expect(partnerPerms.has("platform.analytics.view")).toBe(false);
    expect(partnerPerms.has("platform.mobile_apps.publish_release")).toBe(false);

    for (const template of [schoolAdmin, schoolOwner]) {
      const keys = template.permissions.map((p) => p.permissionKey);
      expect(keys.some((k) => k.startsWith("platform."))).toBe(false);
    }

    const schoolSubjectDecision = evaluateAuthorization({
      permission: "platform.schools.view",
      permissionDefinition: getPermissionDefinition("platform.schools.view")!,
      subject: {
        authenticated: true,
        accountActive: true,
        membershipActive: true,
        schoolActive: true,
        context: "SCHOOL",
        schoolId: "11111111-1111-4111-8111-111111111111",
        membershipId: "mem-school",
        twoFactorVerified: true,
        twoFactorRequired: true,
        grants: [
          {
            permissionKey: "platform.schools.view",
            scopes: ["PLATFORM"],
            schoolId: null,
            branchId: null,
            restrictedResourceIds: [],
          },
        ],
        denies: [],
      },
      policyVersion: 1,
      requestId: "req-1",
    });
    expect(schoolSubjectDecision.allowed).toBe(false);

    const expiredTwoFactorDecision = evaluateAuthorization({
      permission: "platform.schools.view",
      permissionDefinition: getPermissionDefinition("platform.schools.view")!,
      subject: {
        authenticated: true,
        accountActive: true,
        membershipActive: true,
        schoolActive: true,
        context: "PLATFORM",
        schoolId: null,
        membershipId: "mem-plat",
        twoFactorVerified: false,
        twoFactorRequired: true,
        grants: [
          {
            permissionKey: "platform.schools.view",
            scopes: ["PLATFORM"],
            schoolId: null,
            branchId: null,
            restrictedResourceIds: [],
          },
        ],
        denies: [],
      },
      policyVersion: 1,
      requestId: "req-2",
    });
    expect(expiredTwoFactorDecision.allowed).toBe(false);
    expect(expiredTwoFactorDecision.reason).toBe("two_factor_required");
  });

  it("P26-BUG-01: fails closed on getPlatformCommunicationOverview when permission check denies or throws", async () => {
    state.allowedPermissions = new Set();
    await expect(getPlatformCommunicationOverview(state.actor!)).rejects.toThrow(/denied/i);

    state.throwAuthError = true;
    await expect(getPlatformCommunicationOverview(state.actor!)).rejects.toThrow(
      /Permission store connection lost/,
    );

    state.throwAuthError = false;
    state.allowedPermissions = new Set(["platform.operations.view"]);
    const overview = await getPlatformCommunicationOverview(state.actor!);
    expect(overview.schoolsCount).toBe(4);
    expect(overview.privacyGuarantee).toContain("exclude private school conversation contents");
  });

  it("P26-BUG-02: enforces platform authorization before SaaS analytics queries and returns 403 (not 500) on permission errors", async () => {
    state.actor = null;
    const unauth = await getAnalyticsRoute();
    expect(unauth.status).toBe(401);

    state.actor = {
      userId: "00000000-0000-4000-8000-000000000002",
      platformMembershipId: "00000000-0000-4000-8000-000000000020",
      twoFactorVerifiedAt: new Date(),
    };
    state.allowedPermissions = new Set();
    const denied = await getAnalyticsRoute();
    expect(denied.status).toBe(403);
    expect(state.aggregateCalled).toBe(false);

    state.allowedPermissions = new Set(["platform.analytics.view", "platform.billing.invoices.view"]);
    state.billingForbidden = true;
    const billingDenied = await getAnalyticsRoute();
    expect(billingDenied.status).toBe(403);

    state.billingForbidden = false;
    const ok = await getAnalyticsRoute();
    expect(ok.status).toBe(200);
    const json = (await ok.json()) as { data: { scope: string; schoolFinanceFirewallVerified: boolean } };
    expect(json.data.scope).toBe("PLATFORM_SAAS_ONLY");
    expect(json.data.schoolFinanceFirewallVerified).toBe(true);
    expect(state.aggregateCalled).toBe(true);
  });

  it("P26-BUG-03: maps PlatformReportingError 403 cleanly in /api/v1/platform/automation", async () => {
    state.reportingForbidden = true;
    const forbidden = await getAutomationRoute();
    expect(forbidden.status).toBe(403);

    state.reportingForbidden = false;
    const ok = await getAutomationRoute();
    expect(ok.status).toBe(200);
  });
});
