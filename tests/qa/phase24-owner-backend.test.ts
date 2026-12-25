// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defaultRoleTemplates } from "../../packages/permissions/src/registry/role-registry";

const state = vi.hoisted(() => ({
  schoolId: "11111111-1111-4111-8111-111111111111",
  branchId: "aaaa1111-1111-4111-8111-111111111111",
  permissions: [] as string[],
  branchScopeMode: "SCHOOL_WIDE" as "SCHOOL_WIDE" | "SINGLE_BRANCH",
  auditRows: [
    {
      id: "log-1",
      action: "FEE_PAYMENT_RECORDED",
      entityType: "fee_payments",
      branchId: "aaaa1111-1111-4111-8111-111111111111",
      actorId: "u-1",
      createdAt: new Date("2026-12-25T09:00:00.000Z"),
    },
    {
      id: "log-2",
      action: "SUBSCRIPTION_RENEWED",
      entityType: "school_subscription",
      branchId: null,
      actorId: "u-1",
      createdAt: new Date("2026-12-25T08:00:00.000Z"),
    },
    {
      id: "log-3",
      action: "ADMISSION_REVIEWED",
      entityType: "admission_applications",
      branchId: "bbbb2222-2222-4222-8222-222222222222",
      actorId: "u-1",
      createdAt: new Date("2026-12-25T07:00:00.000Z"),
    },
  ],
}));

vi.mock("server-only", () => ({}));
vi.mock("@arclivo/database/client", () => ({
  getPrismaClient: () => ({}),
}));
vi.mock("../../packages/database/src/client", () => ({
  getPrismaClient: () => ({}),
}));
const tenantMock = vi.hoisted(() => ({
  withTenantTransaction: async (
    _prisma: unknown,
    _scope: unknown,
    op: (tx: unknown) => Promise<unknown>,
  ) => {
    const tx = {
      auditLog: {
        findMany: vi.fn(async ({ where }: { where?: { OR?: Array<{ branchId?: string | null }> } }) => {
          if (where?.OR) {
            const allowed = new Set(where.OR.map((c) => c.branchId));
            return state.auditRows.filter((r) => allowed.has(r.branchId));
          }
          return state.auditRows;
        }),
      },
      branch: {
        findMany: vi.fn(async () => [
          { id: "aaaa1111-1111-4111-8111-111111111111", name: "Main Campus" },
          { id: "bbbb2222-2222-4222-8222-222222222222", name: "North Campus" },
        ]),
      },
      user: {
        findMany: vi.fn(async () => [{ id: "u-1", displayName: "Vikram Director" }]),
      },
    };
    return op(tx);
  },
}));
vi.mock("@arclivo/database/tenant", () => tenantMock);
vi.mock("../../packages/database/src/tenant", () => tenantMock);
vi.mock("@/server/authorization-context", () => ({
  getVerifiedSchoolActor: vi.fn(),
}));
vi.mock("@/server/workspace/workspace.service", () => ({
  resolveSchoolWorkspaceContext: vi.fn(),
}));

import { getSchoolActivityTimeline } from "@/server/school/school-erp.service";

function mockWorkspace() {
  return {
    status: "READY" as const,
    context: {
      schoolId: state.schoolId,
      branchId: state.branchId,
      branchScopeMode: state.branchScopeMode,
      userId: "u-1",
      membershipId: "mem-1",
      permissions: state.permissions,
    },
  };
}

describe("Phase 24 School Owner Tenant Separation, Multi-Branch Activity & Billing Guards", () => {
  beforeEach(() => {
    const ownerTemplate = defaultRoleTemplates.find((r) => r.key === "SCHOOL_OWNER")!;
    state.permissions = ownerTemplate.permissions.map((g) => g.permissionKey);
    state.branchScopeMode = "SCHOOL_WIDE";
  });

  it("enforces company SaaS separation on SCHOOL_OWNER while granting school/branch/billing powers", () => {
    const set = new Set(state.permissions);
    expect(set.has("school.update")).toBe(true);
    expect(set.has("branches.manage")).toBe(true);
    expect(set.has("school.workspace.view_all_branches")).toBe(true);
    expect(set.has("school.billing.view")).toBe(true);
    expect(set.has("school.activity.view")).toBe(true);

    // Company SaaS / platform-level privileges MUST NOT exist on SCHOOL_OWNER
    expect(set.has("platform.schools.manage")).toBe(false);
    expect(set.has("platform.billing.payments.approve")).toBe(false);
    expect(set.has("platform.configuration.manage")).toBe(false);
    expect(set.has("platform.system.health")).toBe(false);
  });

  it("hides billing/subscription audit events without school.billing.view and enforces single-branch scope", async () => {
    const ownerAll = await getSchoolActivityTimeline({ workspace: mockWorkspace() as never });
    expect(ownerAll.items.map((i) => i.id)).toEqual(["log-1", "log-2", "log-3"]);

    state.permissions = ["school.activity.view"];
    const noBilling = await getSchoolActivityTimeline({ workspace: mockWorkspace() as never });
    expect(noBilling.items.some((i) => i.entityType.includes("subscription"))).toBe(false);
    expect(noBilling.items.map((i) => i.id)).toEqual(["log-1"]);

    state.permissions = ["school.activity.view", "school.billing.view"];
    state.branchScopeMode = "SINGLE_BRANCH";
    const singleBranch = await getSchoolActivityTimeline({ workspace: mockWorkspace() as never });
    expect(singleBranch.items.map((i) => i.id)).toEqual(["log-1", "log-2"]);

    state.permissions = ["students.view"];
    await expect(
      getSchoolActivityTimeline({ workspace: mockWorkspace() as never }),
    ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
  });
});
