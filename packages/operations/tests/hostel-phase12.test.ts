import { describe, expect, it } from "vitest";
import {
  assertBuildingArchivable,
  assertRoomClearanceCompleted,
  computeMessMealForecast,
  computeNightRollCallSummary,
  hostelAttendanceSessionTypes,
  isHostelActionAllowedOffline,
  isParentConsentStaleAfterEdit,
  mapBedStatusColor,
  mapStudentPresenceColor,
  resolveComplaintEscalationTarget,
  sanitizeHostelLockScreenNotification,
  validateHostelTransfer,
} from "../src/hostel/hostel-phase12";

describe("hostel-phase12 domain rules", () => {
  it("maps bed and student presence colors with semantic labels cleanly", () => {
    expect(mapBedStatusColor("AVAILABLE")).toBe("success");
    expect(mapBedStatusColor("OCCUPIED")).toBe("info");
    expect(mapBedStatusColor("RESERVED")).toBe("warning");
    expect(mapBedStatusColor("MAINTENANCE")).toBe("error");
    expect(mapBedStatusColor("INACTIVE")).toBe("neutral");

    expect(mapStudentPresenceColor("PRESENT")).toBe("success");
    expect(mapStudentPresenceColor("ON_LEAVE")).toBe("info");
    expect(mapStudentPresenceColor("OUTPASS_ACTIVE")).toBe("warning");
    expect(mapStudentPresenceColor("EXCEPTION")).toBe("error");
    expect(mapStudentPresenceColor("PENDING")).toBe("neutral");
  });

  it("prevents archiving occupied buildings and rejects invalid transfers", () => {
    expect(() => assertBuildingArchivable(3)).toThrow("occupied building");
    expect(() => assertBuildingArchivable(0)).not.toThrow();

    expect(
      validateHostelTransfer({
        sourceAllocationStatus: "ACTIVE",
        sourceBedId: "b1",
        targetBedId: "b1",
        targetBedStatus: "AVAILABLE",
        targetRoomStatus: "ACTIVE",
        isTemporary: false,
        effectiveDate: "2026-12-23",
      }).valid,
    ).toBe(false);

    expect(
      validateHostelTransfer({
        sourceAllocationStatus: "ACTIVE",
        sourceBedId: "b1",
        targetBedId: "b2",
        targetBedStatus: "OCCUPIED",
        targetRoomStatus: "ACTIVE",
        isTemporary: false,
        effectiveDate: "2026-12-23",
      }).valid,
    ).toBe(false);

    expect(
      validateHostelTransfer({
        sourceAllocationStatus: "ACTIVE",
        sourceBedId: "b1",
        targetBedId: "b2",
        targetBedStatus: "AVAILABLE",
        targetRoomStatus: "ACTIVE",
        isTemporary: true,
        effectiveDate: "2026-12-23",
        expectedReturnDate: "2026-12-30",
      }).valid,
    ).toBe(true);
  });

  it("computes night roll call honestly without auto-marking missing residents", () => {
    expect(hostelAttendanceSessionTypes).toContain("NIGHT");
    const rollCall = computeNightRollCallSummary({
      rooms: [
        { id: "r1", residentAllocationIds: ["a1", "a2"] },
        { id: "r2", residentAllocationIds: ["a3", "a4"] },
      ],
      attendanceByAllocationId: { a1: "PRESENT", a2: "ABSENT" },
      activeLeaveAllocationIds: new Set(["a3"]),
      activeOutpassAllocationIds: new Set(),
    });
    expect(rollCall.totalExpected).toBe(4);
    expect(rollCall.confirmedPresent).toBe(1);
    expect(rollCall.unresolvedAbsence).toBe(1);
    expect(rollCall.approvedLeave).toBe(1);
    expect(rollCall.pendingVerification).toBe(1);
    expect(rollCall.roomsCompleted).toBe(1);
    expect(rollCall.roomsRemaining).toBe(1);
  });

  it("invalidates stale parent consent on material changes and enforces maintenance clearance & safeguarding offline rules", () => {
    expect(
      isParentConsentStaleAfterEdit({
        originalDepartureIso: "2026-12-24T09:00:00Z",
        originalReturnIso: "2026-12-25T18:00:00Z",
        originalDestination: "Home",
        updatedDepartureIso: "2026-12-24T09:00:00Z",
        updatedReturnIso: "2026-12-26T18:00:00Z",
        updatedDestination: "Home",
      }),
    ).toBe(true);

    expect(
      computeMessMealForecast({
        totalEnrolledStudents: 120,
        studentsOnApprovedLeave: 10,
        studentsOnActiveOutpass: 5,
        temporaryExclusions: 5,
      }).expectedMealCount,
    ).toBe(100);

    expect(() => assertRoomClearanceCompleted({ action: "CLEAR_ROOM", clearedByAuthorizedStaff: false })).toThrow();
    expect(resolveComplaintEscalationTarget({ concernsAssignedWarden: true, priority: "NORMAL" })).toBe("PRINCIPAL_OR_BRANCH_ADMIN");
    expect(sanitizeHostelLockScreenNotification({ category: "WELFARE", title: "Fever", body: "Rohan has fever" }).body).not.toContain("Rohan");

    expect(isHostelActionAllowedOffline("ATTENDANCE_OBSERVATION")).toBe(true);
    expect(isHostelActionAllowedOffline("APPROVE_LEAVE")).toBe(false);
    expect(isHostelActionAllowedOffline("ISSUE_OUTPASS")).toBe(false);
    expect(isHostelActionAllowedOffline("RELEASE_STUDENT")).toBe(false);
  });
});
