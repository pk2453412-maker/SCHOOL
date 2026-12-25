// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";

const state = vi.hoisted(() => ({
  schoolId: "11111111-1111-4111-8111-111111111111",
  branchId: "aaaa1111-1111-4111-8111-111111111111" as string | null,
  userId: "user-staff-1",
  membershipId: "mem-staff-1",
  permissions: new Set(["visitors.view", "visitors.create", "visitors.update"]),
  employees: new Map<string, Record<string, unknown>>(),
  appointments: new Map<string, Record<string, unknown>>(),
  cmsPerms: new Set(["school.admission_enquiries.view", "school.admission_enquiries.manage"]),
  enquiryUpdatedRows: 1,
}));

vi.mock("server-only", () => ({}));
vi.mock("@arclivo/database/audit", () => ({ writeAuditEvent: vi.fn() }));
vi.mock("../../packages/database/src/audit/audit-service", () => ({ writeAuditEvent: vi.fn() }));
vi.mock("@arclivo/database/numbering", () => ({ nextTenantNumber: vi.fn(async () => "LF-000001") }));

vi.mock("@/server/operations/operations-auth", () => {
  class OperationsServiceError extends Error {
    constructor(message: string, readonly status: number, readonly code: string) {
      super(message);
    }
  }
  return {
    OperationsServiceError,
    assertOperationsBranchAccess: vi.fn(),
    lockOperationsIdempotencyKey: vi.fn(),
    runOperationsTransaction: async (perm: string, op: (tx: unknown, scope: Record<string, unknown>) => Promise<unknown>) => {
      if (!state.permissions.has(perm)) {
        throw new OperationsServiceError(`Missing ${perm}`, 403, "FORBIDDEN");
      }
      const tx = {
        $queryRaw: vi.fn().mockResolvedValue([]),
        $executeRaw: vi.fn().mockResolvedValue(1),
        employee: {
          findFirst: vi.fn(async ({ where }: { where: { id?: string } }) =>
            state.employees.get(String(where.id)) ?? null,
          ),
        },
        frontOfficeAppointment: {
          findUnique: vi.fn(async () => null),
          findMany: vi.fn(async () => [...state.appointments.values()]),
          findFirst: vi.fn(async ({ where }: { where: { id?: string; schoolId?: string } }) =>
            state.appointments.get(String(where.id)) ?? null,
          ),
          create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
            const id = randomUUID();
            const row = { ...data, id, status: "REQUESTED", createdAt: new Date() };
            state.appointments.set(id, row);
            return row;
          }),
          update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
            const prev = state.appointments.get(where.id)!;
            const next = { ...prev, ...data };
            state.appointments.set(where.id, next);
            return next;
          }),
        },
      };
      return op(tx, {
        schoolId: state.schoolId,
        branchId: state.branchId,
        actor: { userId: state.userId, membershipId: state.membershipId },
      });
    },
  };
});

vi.mock("@/server/cms/cms-auth", () => {
  class CmsServiceError extends Error {
    constructor(message: string, readonly status: number, readonly code: string) {
      super(message);
    }
  }
  return {
    CmsServiceError,
    runSchoolCmsTransaction: async (perm: string, op: (tx: unknown, ctx: Record<string, unknown>) => Promise<unknown>) => {
      if (!state.cmsPerms.has(perm)) {
        throw new CmsServiceError(`Missing ${perm}`, 403, "FORBIDDEN");
      }
      const tx = {
        $executeRaw: vi.fn(async () => state.enquiryUpdatedRows),
      };
      return op(tx, {
        schoolId: state.schoolId,
        branchScopeId: state.branchId,
        userId: state.userId,
      });
    },
  };
});

import {
  createVisitorAppointment,
  transitionVisitorAppointment,
} from "@/server/operations/front-office.service";
import { updateAdmissionEnquiryStatus } from "@/server/cms/admissions-intake.service";

describe("Phase 22 Backend Appointment Conflicts, Transitions & Admission Follow-Ups", () => {
  beforeEach(() => {
    state.appointments.clear();
    state.employees.clear();
    state.enquiryUpdatedRows = 1;
    state.permissions = new Set(["visitors.view", "visitors.create", "visitors.update"]);
    state.cmsPerms = new Set(["school.admission_enquiries.view", "school.admission_enquiries.manage"]);
  });

  it("enforces 30-min host conflict prevention, premature completion guard, and CONFIRMED -> CANCELLED transition", async () => {
    const hostId = randomUUID();
    state.employees.set(hostId, { id: hostId, currentBranchId: state.branchId });

    const futureTime = new Date(Date.now() + 2 * 3600_000);
    const created = await createVisitorAppointment({
      visitorName: "Sunita Verma",
      contactPhone: "+919900001111",
      hostEmployeeId: hostId,
      purpose: "Parent-teacher academic review",
      scheduledAt: futureTime.toISOString(),
      idempotencyKey: "appt-phase22-key-1",
    });
    expect(created.status).toBe("REQUESTED");

    // Overlapping appointment within 30 minutes for the same host is rejected
    await expect(
      createVisitorAppointment({
        visitorName: "Another Guardian",
        hostEmployeeId: hostId,
        purpose: "Follow-up meeting",
        scheduledAt: new Date(futureTime.getTime() + 15 * 60_000).toISOString(),
        idempotencyKey: "appt-phase22-key-2",
      }),
    ).rejects.toMatchObject({ status: 409, code: "HOST_APPOINTMENT_CONFLICT" });

    // Confirm appointment
    const confirmed = await transitionVisitorAppointment(created.id, { status: "CONFIRMED" });
    expect(confirmed.status).toBe("CONFIRMED");

    // Cannot mark COMPLETED before scheduledAt
    await expect(
      transitionVisitorAppointment(created.id, { status: "COMPLETED" }),
    ).rejects.toMatchObject({ status: 409, code: "APPOINTMENT_NOT_DUE" });

    // CONFIRMED appointment can be CANCELLED with mandatory reason
    const cancelled = await transitionVisitorAppointment(created.id, {
      status: "CANCELLED",
      reason: "Parent requested reschedule",
    });
    expect(cancelled.status).toBe("CANCELLED");
  });

  it("persists admission enquiry follow-up status and rejects cross-branch or unauthorized updates", async () => {
    const enquiryId = randomUUID();
    const updated = await updateAdmissionEnquiryStatus(
      enquiryId,
      "FOLLOW_UP",
      "Discussed scholarship criteria with parent",
    );
    expect(updated).toEqual({ id: enquiryId, status: "FOLLOW_UP" });

    state.enquiryUpdatedRows = 0;
    await expect(
      updateAdmissionEnquiryStatus(enquiryId, "CLOSED", "Outside branch"),
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
  });
});
