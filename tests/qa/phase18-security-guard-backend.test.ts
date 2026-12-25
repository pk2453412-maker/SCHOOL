// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";

const state = vi.hoisted(() => ({
  schoolId: "11111111-1111-4111-8111-111111111111",
  branchId: "aaaa1111-1111-4111-8111-111111111111" as string | null,
  authorizedBranchIds: ["aaaa1111-1111-4111-8111-111111111111"] as string[],
  userId: "user-guard-1",
  membershipId: "mem-guard-1",
  permissions: ["visitors.view", "visitors.create", "visitors.update", "visitors.request_pickup"] as string[],
  schoolWidePermissions: [] as string[],
  visitors: new Map<string, Record<string, unknown>>(),
  appointments: new Map<string, Record<string, unknown>>(),
  pickups: new Map<string, Record<string, unknown>>(),
  lostFound: new Map<string, Record<string, unknown>>(),
  students: new Map<string, Record<string, unknown>>(),
  employees: new Map<string, Record<string, unknown>>(),
  guardianLinks: new Map<string, Record<string, unknown>>(),
  guardianRels: new Map<string, Record<string, unknown>>(),
  gatePasses: new Map<string, Record<string, unknown>>(),
  hostelLeaves: new Map<string, Record<string, unknown>>(),
  hostelAllocs: new Map<string, Record<string, unknown>>(),
  audits: [] as Array<Record<string, unknown>>,
}));

function buildMockTx() {
  return {
    $queryRaw: vi.fn().mockResolvedValue([]),
    $executeRaw: vi.fn().mockResolvedValue(1),
    mobileSecurityEvent: { create: vi.fn().mockResolvedValue({}) },
    frontOfficeVisitor: {
      findMany: vi.fn(async ({ where }: { where?: Record<string, unknown> } = {}) =>
        [...state.visitors.values()].filter(
          (v) =>
            (!where?.schoolId || v.schoolId === where.schoolId) &&
            (!where?.branchId || v.branchId === where.branchId),
        ),
      ),
      findUnique: vi.fn(async ({ where }: { where: { schoolId_idempotencyKey?: { schoolId: string; idempotencyKey: string } } }) => {
        const key = where.schoolId_idempotencyKey;
        if (!key) return null;
        return [...state.visitors.values()].find((v) => v.schoolId === key.schoolId && v.idempotencyKey === key.idempotencyKey) ?? null;
      }),
      findFirst: vi.fn(async ({ where }: { where: Record<string, unknown> }) =>
        [...state.visitors.values()].find((v) => {
          if (where.id && v.id !== where.id) return false;
          if (where.schoolId && v.schoolId !== where.schoolId) return false;
          if (where.passToken && v.passToken !== where.passToken) return false;
          if (where.status && v.status !== where.status) return false;
          if (typeof where.branchId === "string" && v.branchId !== where.branchId) return false;
          if (where.branchId && typeof where.branchId === "object" && "in" in where.branchId) {
            if (!(where.branchId as { in: string[] }).in.includes(String(v.branchId))) return false;
          }
          return true;
        }) ?? null,
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const id = (data.id as string) || randomUUID();
        const row = { ...data, id };
        state.visitors.set(id, row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const prev = state.visitors.get(where.id)!;
        const next = { ...prev, ...data };
        state.visitors.set(where.id, next);
        return next;
      }),
    },
    frontOfficeAppointment: {
      findMany: vi.fn(async () => [...state.appointments.values()]),
      findUnique: vi.fn(async () => null),
      findFirst: vi.fn(async () => null),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => data),
    },
    studentPickupRelease: {
      findMany: vi.fn(async () => [...state.pickups.values()]),
      findUnique: vi.fn(async ({ where }: { where: { schoolId_idempotencyKey?: { schoolId: string; idempotencyKey: string } } }) => {
        const key = where.schoolId_idempotencyKey;
        if (!key) return null;
        return [...state.pickups.values()].find((p) => p.schoolId === key.schoolId && p.idempotencyKey === key.idempotencyKey) ?? null;
      }),
      findFirst: vi.fn(async ({ where }: { where: { id?: string; schoolId?: string } }) =>
        [...state.pickups.values()].find(
          (p) => (!where.id || p.id === where.id) && (!where.schoolId || p.schoolId === where.schoolId),
        ) ?? null,
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const id = randomUUID();
        const row = { ...data, id, status: data.status ?? "REQUESTED", createdAt: new Date() };
        state.pickups.set(id, row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const prev = state.pickups.get(where.id)!;
        const next = { ...prev, ...data };
        state.pickups.set(where.id, next);
        return next;
      }),
    },
    lostFoundItem: {
      findMany: vi.fn(async () => [...state.lostFound.values()]),
    },
    hostelGatePass: {
      findMany: vi.fn(async () => [...state.gatePasses.values()]),
      findFirst: vi.fn(async ({ where }: { where: Record<string, unknown> }) =>
        [...state.gatePasses.values()].find((gp) => {
          if (where.schoolId && gp.schoolId !== where.schoolId) return false;
          if (where.passNumber && gp.passNumber !== where.passNumber) return false;
          if (where.branchId && typeof where.branchId === "object" && "in" in where.branchId) {
            if (!(where.branchId as { in: string[] }).in.includes(String(gp.branchId))) return false;
          }
          return true;
        }) ?? null,
      ),
    },
    hostelLeaveRequest: {
      findMany: vi.fn(async () => [...state.hostelLeaves.values()]),
      findFirst: vi.fn(async ({ where }: { where: { id?: string; schoolId?: string } }) =>
        state.hostelLeaves.get(String(where.id)) ?? null,
      ),
    },
    hostelAllocation: {
      findFirst: vi.fn(async ({ where }: { where: { id?: string; status?: string } }) => {
        const alloc = state.hostelAllocs.get(String(where.id));
        if (!alloc) return null;
        if (where.status && alloc.status !== where.status) return null;
        return alloc;
      }),
    },
    student: {
      findMany: vi.fn(async () => [...state.students.values()]),
      findFirst: vi.fn(async ({ where }: { where: { id?: string; schoolId?: string; status?: string } }) => {
        const stu = state.students.get(String(where.id));
        if (!stu) return null;
        if (where.schoolId && stu.schoolId !== where.schoolId) return null;
        if (where.status && stu.status !== where.status) return null;
        return stu;
      }),
    },
    employee: {
      findMany: vi.fn(async () => [...state.employees.values()]),
      findFirst: vi.fn(async ({ where }: { where: { id?: string } }) => state.employees.get(String(where.id)) ?? null),
    },
    guardianAccountLink: {
      findFirst: vi.fn(async ({ where }: { where: { schoolId?: string; userId?: string; status?: string } }) =>
        [...state.guardianLinks.values()].find(
          (l) => l.schoolId === where.schoolId && l.userId === where.userId && l.status === where.status,
        ) ?? null,
      ),
    },
    studentGuardianRelationship: {
      findMany: vi.fn(async () => [...state.guardianRels.values()]),
      findFirst: vi.fn(async ({ where }: { where: Record<string, unknown> }) =>
        [...state.guardianRels.values()].find((r) => {
          if (where.id && r.id !== where.id) return false;
          if (where.schoolId && r.schoolId !== where.schoolId) return false;
          if (where.studentId && r.studentId !== where.studentId) return false;
          if (where.guardianId && r.guardianId !== where.guardianId) return false;
          if (where.status && r.status !== where.status) return false;
          if (where.isAuthorizedPickup === true && r.isAuthorizedPickup !== true) return false;
          if (where.revokedAt === null && r.revokedAt !== null) return false;
          if (where.verifiedAt && r.verifiedAt == null) return false;
          return true;
        }) ?? null,
      ),
    },
  };
}

vi.mock("server-only", () => ({}));
vi.mock("../../packages/database/src/audit/audit-service", () => ({
  writeAuditEvent: vi.fn(async (_tx: unknown, _ctx: unknown, evt: Record<string, unknown>) => {
    state.audits.push(evt);
  }),
}));
vi.mock("@arclivo/database/audit", () => ({
  writeAuditEvent: vi.fn(async (_tx: unknown, _ctx: unknown, evt: Record<string, unknown>) => {
    state.audits.push(evt);
  }),
}));
vi.mock("../../packages/database/src/client", () => ({ getPrismaClient: () => ({}) }));
vi.mock("../../packages/database/src/tenant/index", () => ({
  withTenantTransaction: async (_prisma: unknown, _ctx: unknown, op: (tx: unknown) => Promise<unknown>) =>
    op(buildMockTx()),
}));
vi.mock("../../packages/database/src/numbering/number-series", () => ({
  nextTenantNumber: vi.fn(async () => "LF-000001"),
}));
vi.mock("@arclivo/database/client", () => ({ getPrismaClient: () => ({}) }));
vi.mock("@arclivo/database/tenant", () => ({
  withTenantTransaction: async (_prisma: unknown, _ctx: unknown, op: (tx: unknown) => Promise<unknown>) =>
    op(buildMockTx()),
}));
vi.mock("@arclivo/database/numbering", () => ({
  nextTenantNumber: vi.fn(async () => "LF-000001"),
}));
vi.mock("@/server/authorization-context", () => ({
  getVerifiedSchoolActorWithSession: async () => ({
    actor: { userId: state.userId, schoolId: state.schoolId, membershipId: state.membershipId },
    session: { sessionId: "sess-guard-1" },
    rawSessionToken: null,
  }),
}));
vi.mock("@/server/workspace/workspace.service", () => ({
  resolveSchoolWorkspaceContext: async () => ({
    status: "READY",
    context: {
      schoolId: state.schoolId,
      branchId: state.branchId,
      authorizedBranchIds: state.authorizedBranchIds,
      permissions: state.permissions,
      schoolWidePermissions: state.schoolWidePermissions,
      timezone: "Asia/Kolkata",
    },
  }),
}));
vi.mock("@/server/operations/operations-auth", async () => {
  class OperationsServiceError extends Error {
    constructor(message: string, readonly status: number, readonly code: string) {
      super(message);
    }
  }
  return {
    OperationsServiceError,
    assertOperationsBranchAccess: vi.fn(async () => undefined),
    lockOperationsIdempotencyKey: vi.fn(async () => undefined),
    runOperationsTransaction: async (perm: string, op: (tx: unknown, scope: Record<string, unknown>) => Promise<unknown>) => {
      if (!state.permissions.includes(perm)) {
        throw new OperationsServiceError(`Missing ${perm}`, 403, "FORBIDDEN");
      }
      return op(buildMockTx(), {
        schoolId: state.schoolId,
        branchId: state.branchId,
        actor: { userId: state.userId, membershipId: state.membershipId },
      });
    },
  };
});

import {
  checkInVisitor,
  checkOutVisitor,
  createGuardianPickupRequest,
  listFrontOfficeRecords,
  releaseStudentPickup,
  verifyFrontOfficeVisitorPass,
} from "@/server/operations/front-office.service";
import { verifyMobileScannedCode } from "@/server/mobile/mobile-core.service";

describe("Phase 18 Security Guard Backend Verification", () => {
  beforeEach(() => {
    state.visitors.clear();
    state.appointments.clear();
    state.pickups.clear();
    state.lostFound.clear();
    state.students.clear();
    state.employees.clear();
    state.guardianLinks.clear();
    state.guardianRels.clear();
    state.gatePasses.clear();
    state.hostelLeaves.clear();
    state.hostelAllocs.clear();
    state.audits = [];
    state.branchId = "aaaa1111-1111-4111-8111-111111111111";
    state.authorizedBranchIds = ["aaaa1111-1111-4111-8111-111111111111"];
    state.userId = "user-guard-1";
    state.permissions = ["visitors.view", "visitors.create", "visitors.update", "visitors.request_pickup"];
    state.schoolWidePermissions = [];
  });

  it("verifies active/expired/checked-out visitor pass tokens and prevents double checkout inconsistency", async () => {
    const checkedIn = await checkInVisitor({
      visitorName: "Vikram Courier",
      organization: "BlueDart Campus Delivery",
      purpose: "Deliver exam parcels to office",
      visitorCount: 1,
      idempotencyKey: "vis-checkin-001",
    });
    expect(checkedIn.status).toBe("CHECKED_IN");

    const verifyActive = await verifyFrontOfficeVisitorPass(`VISITOR:${checkedIn.passToken}`);
    expect(verifyActive.verified).toBe(true);
    expect(verifyActive.state).toBe("ACTIVE");

    // Simulate expired pass
    state.visitors.set(checkedIn.id, {
      ...state.visitors.get(checkedIn.id)!,
      passExpiresAt: new Date(Date.now() - 60_000),
    });
    const verifyExpired = await verifyFrontOfficeVisitorPass(checkedIn.passToken);
    expect(verifyExpired.verified).toBe(false);
    expect(verifyExpired.state).toBe("EXPIRED");

    await checkOutVisitor(checkedIn.id, { idempotencyKey: "vis-checkout-001" });
    const verifyOut = await verifyFrontOfficeVisitorPass(checkedIn.passToken);
    expect(verifyOut.verified).toBe(false);
    expect(verifyOut.state).toBe("CHECKED_OUT");
  });

  it("blocks student release when guardian pickup authorization is revoked or user tries self-release", async () => {
    const studentId = randomUUID();
    const guardianId = randomUUID();
    const relId = randomUUID();
    state.students.set(studentId, {
      id: studentId,
      schoolId: state.schoolId,
      currentBranchId: state.branchId,
      preferredDisplayName: "Rohan Mehta",
      admissionNumber: "ADM-101",
      status: "ACTIVE",
    });
    state.guardianLinks.set("gl-1", {
      schoolId: state.schoolId,
      userId: "user-parent-1",
      guardianId,
      status: "ACTIVE",
    });
    state.guardianRels.set(relId, {
      id: relId,
      schoolId: state.schoolId,
      studentId,
      guardianId,
      relationshipType: "FATHER",
      isAuthorizedPickup: true,
      status: "ACTIVE",
      revokedAt: null,
      verifiedAt: new Date("2026-04-01"),
      guardian: { fullName: "Suresh Mehta" },
    });

    state.userId = "user-parent-1";
    const req = await createGuardianPickupRequest({
      studentId,
      pickupPersonName: "Suresh Mehta",
      reason: "Medical appointment",
      idempotencyKey: "pickup-req-001",
    });

    // Guardian cannot release the student themselves (separation of duties)
    await expect(
      releaseStudentPickup(req.id, { identityVerified: true, idempotencyKey: "pickup-rel-self" }),
    ).rejects.toMatchObject({ status: 403 });

    // Switch to distinct guard, then revoke guardian pickup authorization
    state.userId = "user-guard-1";
    state.guardianRels.set(relId, {
      ...state.guardianRels.get(relId)!,
      isAuthorizedPickup: false,
      revokedAt: new Date(),
    });

    await expect(
      releaseStudentPickup(req.id, { identityVerified: true, idempotencyKey: "pickup-rel-revoked" }),
    ).rejects.toMatchObject({ status: 403, code: "GUARDIAN_NOT_AUTHORIZED" });

    // Front office listing surfaces authorizationValid === false & readable student name
    const records = await listFrontOfficeRecords({ limit: 20 });
    expect(records.pickupReleases[0]?.studentName).toBe("Rohan Mehta");
    expect(records.pickupReleases[0]?.authorizationValid).toBe(false);

    // Restore authorization -> guard verifies ID and releases student cleanly
    state.guardianRels.set(relId, {
      ...state.guardianRels.get(relId)!,
      isAuthorizedPickup: true,
      revokedAt: null,
    });
    const released = await releaseStudentPickup(req.id, {
      identityVerified: true,
      idempotencyKey: "pickup-rel-ok",
    });
    expect(released.status).toBe("RELEASED");
    expect(released.releasedAt).toBeTruthy();

    // Second release attempt is rejected
    await expect(
      releaseStudentPickup(req.id, { identityVerified: true, idempotencyKey: "pickup-rel-dup" }),
    ).rejects.toMatchObject({ status: 404, code: "PICKUP_NOT_PENDING" });
  });

  it("enforces branch scope and live guardian/leave verification on GATE_PASS QR scan", async () => {
    const studentId = randomUUID();
    const allocId = randomUUID();
    const leaveId = randomUUID();
    const relId = randomUUID();
    const passId = randomUUID();

    state.students.set(studentId, {
      id: studentId,
      schoolId: state.schoolId,
      preferredDisplayName: "Ananya Verma",
      admissionNumber: "ADM-205",
      status: "ACTIVE",
    });
    state.hostelAllocs.set(allocId, {
      id: allocId,
      schoolId: state.schoolId,
      studentId,
      status: "ACTIVE",
    });
    state.hostelLeaves.set(leaveId, {
      id: leaveId,
      schoolId: state.schoolId,
      allocationId: allocId,
      studentId,
      guardianRelationshipId: relId,
      status: "APPROVED",
      guardianAuthorizedAt: new Date("2026-04-01"),
      departureAt: new Date(Date.now() - 3600_000),
      returnBy: new Date(Date.now() + 7200_000),
    });
    state.guardianRels.set(relId, {
      id: relId,
      schoolId: state.schoolId,
      studentId,
      status: "ACTIVE",
      isAuthorizedPickup: true,
      revokedAt: null,
      verifiedAt: new Date("2026-04-01"),
    });
    state.gatePasses.set(passId, {
      id: passId,
      schoolId: state.schoolId,
      branchId: "aaaa1111-1111-4111-8111-111111111111",
      leaveRequestId: leaveId,
      pickupGuardianRelationshipId: relId,
      passNumber: "GP-2026-001",
      pickupPersonName: "Rajesh Verma",
      status: "APPROVED",
      validUntil: new Date(Date.now() + 3600_000),
    });

    // Guard in Branch A verifies valid Hostel Gate Pass with requiresStaffIdentityCheck === true
    const validRes = await verifyMobileScannedCode({ rawContent: "GATEPASS:GP-2026-001", expectedKind: "GATE_PASS" });
    expect(validRes.verified).toBe(true);
    expect(validRes.requiresStaffIdentityCheck).toBe(true);
    expect((validRes.record as { studentName?: string } | null)?.studentName).toBe("Ananya Verma");

    // Revoking guardian relationship causes gate pass scan to return verified === false
    state.guardianRels.set(relId, { ...state.guardianRels.get(relId)!, isAuthorizedPickup: false });
    const revokedRes = await verifyMobileScannedCode({ rawContent: "GATEPASS:GP-2026-001", expectedKind: "GATE_PASS" });
    expect(revokedRes.verified).toBe(false);

    // Guard assigned to Branch B cannot read Branch A's gate pass
    state.guardianRels.set(relId, { ...state.guardianRels.get(relId)!, isAuthorizedPickup: true });
    state.branchId = "bbbb2222-2222-4222-8222-222222222222";
    state.authorizedBranchIds = ["bbbb2222-2222-4222-8222-222222222222"];
    const crossBranchRes = await verifyMobileScannedCode({ rawContent: "GATEPASS:GP-2026-001", expectedKind: "GATE_PASS" });
    expect(crossBranchRes.verified).toBe(false);
    expect(crossBranchRes.record).toBeNull();
  });
});
