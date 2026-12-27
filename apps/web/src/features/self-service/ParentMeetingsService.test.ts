import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  actor: {
    userId: "user-parent",
    schoolId: "school-1",
    membershipId: "membership-1",
  },
  tx: {
    guardianAccountLink: { findFirst: vi.fn() },
    studentGuardianRelationship: { findMany: vi.fn() },
    parentTeacherMeetingSlot: { findMany: vi.fn(), findFirst: vi.fn(), updateMany: vi.fn() },
    parentTeacherMeetingBooking: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
    },
    employee: { findMany: vi.fn() },
    $executeRaw: vi.fn(),
  },
  audit: vi.fn(),
}));

vi.mock("@arclivo/database/client", () => ({ getPrismaClient: () => ({}) }));
vi.mock("@arclivo/database/tenant", () => ({
  withTenantTransaction: async (
    _client: unknown,
    _scope: unknown,
    callback: (tx: typeof mocks.tx) => unknown,
  ) => callback(mocks.tx),
}));
vi.mock("@arclivo/database/audit", () => ({ writeAuditEvent: mocks.audit }));
vi.mock("@/server/authorization-context", () => ({
  getVerifiedSchoolActor: async () => mocks.actor,
}));
vi.mock("@/server/workspace/workspace.service", () => ({
  resolveSchoolWorkspaceContext: async () => ({
    status: "READY",
    context: {
      hasSchoolWideAccess: false,
      branchScopeMode: "SINGLE_BRANCH",
      branchId: "branch-1",
      authorizedBranchIds: ["branch-1"],
      academicSessionId: "session-1",
    },
  }),
  WorkspaceError: class WorkspaceError extends Error {
    constructor(
      message: string,
      readonly status: number,
      readonly code: string,
    ) {
      super(message);
    }
  },
}));

import {
  rescheduleParentTeacherMeetingBooking,
  bookParentTeacherMeeting,
  getParentTeacherMeetingOverview,
} from "@/server/workspace/parent-meetings.service";

describe("parent meeting authorization and booking transitions", () => {
  beforeEach(() => {
    mocks.tx.guardianAccountLink.findFirst.mockReset();
    mocks.tx.studentGuardianRelationship.findMany.mockReset();
    mocks.tx.parentTeacherMeetingSlot.findMany.mockReset();
    mocks.tx.parentTeacherMeetingSlot.findFirst.mockReset();
    mocks.tx.parentTeacherMeetingSlot.updateMany.mockReset();
    mocks.tx.parentTeacherMeetingBooking.findMany.mockReset();
    mocks.tx.parentTeacherMeetingBooking.findFirst.mockReset();
    mocks.tx.parentTeacherMeetingBooking.create.mockReset();
    mocks.tx.parentTeacherMeetingBooking.updateMany.mockReset();
    mocks.tx.employee.findMany.mockReset();
    mocks.tx.$executeRaw.mockReset();
    mocks.audit.mockReset();
    mocks.tx.guardianAccountLink.findFirst.mockResolvedValue({ guardianId: "guardian-1" });
    mocks.tx.studentGuardianRelationship.findMany.mockResolvedValue([
      { student: { id: "child-1", preferredDisplayName: "Asha Rao", admissionNumber: "A-01" } },
    ]);
    mocks.tx.parentTeacherMeetingSlot.findMany.mockResolvedValue([]);
    mocks.tx.parentTeacherMeetingBooking.findMany.mockResolvedValue([]);
    mocks.tx.employee.findMany.mockResolvedValue([]);
  });

  it("lists only academic-enabled active relationships and the selected workspace session", async () => {
    mocks.tx.parentTeacherMeetingSlot.findMany.mockResolvedValue([
      {
        id: "slot-1",
        teacherId: "teacher-1",
        startTime: new Date("2026-12-21T10:00:00.000Z"),
        endTime: new Date("2026-12-21T10:15:00.000Z"),
        meeting: {
          id: "meeting-1",
          title: "Term review",
          description: null,
          meetingDate: new Date("2026-12-21T00:00:00.000Z"),
          location: "Room 4",
        },
      },
    ]);
    mocks.tx.employee.findMany.mockResolvedValue([
      { id: "teacher-1", displayName: "Nisha Teacher" },
    ]);

    const result = await getParentTeacherMeetingOverview();

    expect(result.children).toEqual([{ id: "child-1", name: "Asha Rao", admissionNumber: "A-01" }]);
    expect(result.slots[0].teacherName).toBe("Nisha Teacher");
    expect(mocks.tx.studentGuardianRelationship.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: "ACTIVE",
          verifiedAt: { not: null },
          canAccessAcademics: true,
          student: expect.objectContaining({
            enrollments: { some: { status: "ACTIVE", academicSessionId: "session-1" } },
          }),
        }),
      }),
    );
  });

  it("rejects booking for a child outside the verified guardian scope", async () => {
    await expect(
      bookParentTeacherMeeting({ studentId: "child-other", slotId: "slot-1" }),
    ).rejects.toMatchObject({
      status: 404,
      code: "CHILD_NOT_FOUND",
    });
    expect(mocks.tx.parentTeacherMeetingSlot.findFirst).not.toHaveBeenCalled();
  });

  it("does not create a booking after a concurrent request claims the slot", async () => {
    mocks.tx.parentTeacherMeetingSlot.findFirst.mockResolvedValue({
      id: "slot-1",
      meetingId: "meeting-1",
      teacherId: "teacher-1",
      startTime: new Date(Date.now() + 60 * 60 * 1000),
      endTime: new Date(Date.now() + 75 * 60 * 1000),
    });
    mocks.tx.parentTeacherMeetingBooking.findFirst.mockResolvedValue(null);
    mocks.tx.parentTeacherMeetingSlot.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      bookParentTeacherMeeting({ studentId: "child-1", slotId: "slot-1" }),
    ).rejects.toMatchObject({
      status: 409,
      code: "MEETING_SLOT_UNAVAILABLE",
    });
    expect(mocks.tx.parentTeacherMeetingBooking.create).not.toHaveBeenCalled();
  });

  it("restricts rescheduling to the original meeting and rejects a concurrent cancellation", async () => {
    const tx = mocks.tx;
    tx.parentTeacherMeetingBooking.findFirst.mockResolvedValue({
      id: "booking",
      slotId: "old",
      studentId: "child-1",
      status: "CONFIRMED",
      slot: { startTime: new Date(Date.now() + 600000), meeting: { id: "original" } },
    });
    tx.parentTeacherMeetingSlot.findFirst.mockResolvedValue({ id: "new" });
    tx.parentTeacherMeetingSlot.updateMany.mockResolvedValue({ count: 1 });
    tx.parentTeacherMeetingBooking.updateMany.mockResolvedValue({ count: 0 });
    await expect(rescheduleParentTeacherMeetingBooking("booking", "new")).rejects.toMatchObject({
      code: "BOOKING_CHANGED",
    });
    expect(tx.parentTeacherMeetingSlot.findFirst.mock.calls[0][0].where).toMatchObject({
      meetingId: "original",
      status: "AVAILABLE",
    });
    expect(tx.parentTeacherMeetingBooking.updateMany.mock.calls[0][0].where).toMatchObject({
      slotId: "old",
      status: "CONFIRMED",
      guardianUserId: "user-parent",
    });
    expect(mocks.audit).not.toHaveBeenCalled();
  });
});
