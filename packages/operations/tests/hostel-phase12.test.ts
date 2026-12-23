import { describe, expect, it } from "vitest";
import {
  assertBuildingArchivable,
  assertRoomClearanceCompleted,
  buildHostelReportCsv,
  computeMessMealForecast,
  computeNightRollCallSummary,
  computeStudentPresenceState,
  createHostelBuildingSchema,
  createHostelFloorSchema,
  hostelAttendanceSessionTypes,
  hostelCheckoutClearanceSchema,
  hostelCheckInSchema,
  hostelHandoverVerificationMethods,
  hostelLeaveCategories,
  hostelMealAttendanceSchema,
  hostelMessMenuSchema,
  hostelOperationalRecordSchema,
  hostelOutpassCategories,
  hostelRoomTypes,
  hostelSessionAttendanceBatchSchema,
  hostelTransferSchema,
  hostelVisitorCreateSchema,
  isHostelActionAllowedOffline,
  isParentConsentStaleAfterEdit,
  mapBedStatusColor,
  mapStudentPresenceColor,
  resolveComplaintEscalationTarget,
  sanitizeCsvCell,
  sanitizeHostelLockScreenNotification,
  updateHostelBedStatusSchema,
  validateGuardianHandover,
  validateHostelTransfer,
  validateOutpassEligibility,
} from "../src/hostel/hostel-phase12";

const HOSTEL_ID = "10000000-0000-4000-8000-000000000001";
const BUILDING_ID = "10000000-0000-4000-8000-000000000002";
const ROOM_ID = "10000000-0000-4000-8000-000000000003";
const BED_ID = "10000000-0000-4000-8000-000000000004";
const ALLOC_ID = "10000000-0000-4000-8000-000000000005";
const STUDENT_ID = "10000000-0000-4000-8000-000000000006";

describe("hostel-phase12 domain rules & schemas", () => {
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

  it("computes student presence priority accurately across absence, outpass, leave, present, pending", () => {
    expect(
      computeStudentPresenceState({
        observationStatus: "ABSENT",
        hasActiveLeave: false,
        hasActiveOutpass: false,
        hasOverdueReturn: false,
      }),
    ).toBe("EXCEPTION");
    expect(
      computeStudentPresenceState({
        observationStatus: "PRESENT",
        hasActiveLeave: false,
        hasActiveOutpass: true,
        hasOverdueReturn: true,
      }),
    ).toBe("EXCEPTION");
    expect(
      computeStudentPresenceState({
        observationStatus: null,
        hasActiveLeave: false,
        hasActiveOutpass: true,
        hasOverdueReturn: false,
      }),
    ).toBe("OUTPASS_ACTIVE");
    expect(
      computeStudentPresenceState({
        observationStatus: null,
        hasActiveLeave: true,
        hasActiveOutpass: false,
        hasOverdueReturn: false,
      }),
    ).toBe("ON_LEAVE");
    expect(
      computeStudentPresenceState({
        observationStatus: "PRESENT",
        hasActiveLeave: false,
        hasActiveOutpass: false,
        hasOverdueReturn: false,
      }),
    ).toBe("PRESENT");
    expect(
      computeStudentPresenceState({
        observationStatus: null,
        hasActiveLeave: false,
        hasActiveOutpass: false,
        hasOverdueReturn: false,
      }),
    ).toBe("PENDING");
  });

  it("prevents archiving occupied buildings and validates permanent & temporary transfers", () => {
    expect(() => assertBuildingArchivable(3)).toThrow("occupied building");
    expect(() => assertBuildingArchivable(0)).not.toThrow();

    expect(
      validateHostelTransfer({
        sourceAllocationStatus: "INACTIVE",
        sourceBedId: "b1",
        targetBedId: "b2",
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
        targetRoomStatus: "MAINTENANCE",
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
        expectedReturnDate: "2026-12-20",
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

  it("validates outpass eligibility and enforces strict guardian identity verification (never PHONE_ONLY)", () => {
    const futureIso = new Date(Date.now() + 86_400_000).toISOString();
    const pastIso = new Date(Date.now() - 86_400_000).toISOString();

    expect(
      validateOutpassEligibility({
        leaveStatus: "APPROVED",
        guardianAuthorizedAt: new Date().toISOString(),
        returnByIso: futureIso,
        hasExistingActivePass: true,
      }).eligible,
    ).toBe(false);

    expect(
      validateOutpassEligibility({
        leaveStatus: "PENDING",
        guardianAuthorizedAt: new Date().toISOString(),
        returnByIso: futureIso,
        hasExistingActivePass: false,
      }).eligible,
    ).toBe(false);

    expect(
      validateOutpassEligibility({
        leaveStatus: "APPROVED",
        guardianAuthorizedAt: null,
        returnByIso: futureIso,
        hasExistingActivePass: false,
      }).eligible,
    ).toBe(false);

    expect(
      validateOutpassEligibility({
        leaveStatus: "APPROVED",
        guardianAuthorizedAt: new Date().toISOString(),
        returnByIso: pastIso,
        hasExistingActivePass: false,
      }).eligible,
    ).toBe(false);

    expect(
      validateOutpassEligibility({
        leaveStatus: "APPROVED",
        guardianAuthorizedAt: new Date().toISOString(),
        returnByIso: futureIso,
        hasExistingActivePass: false,
      }).eligible,
    ).toBe(true);

    expect(
      validateGuardianHandover({
        passStatus: "APPROVED",
        validUntilIso: futureIso,
        expectedPickupPersonName: "Rajesh Sharma",
        verifiedPickupPersonName: "Rajesh Sharma",
        verificationMethod: "PHONE_ONLY",
        identityConfirmed: true,
      }),
    ).toEqual({
      valid: false,
      reason: "Phone number matching alone is insufficient for student handover.",
    });

    expect(
      validateGuardianHandover({
        passStatus: "RELEASED",
        validUntilIso: futureIso,
        expectedPickupPersonName: "Rajesh Sharma",
        verifiedPickupPersonName: "Rajesh Sharma",
        verificationMethod: "GUARDIAN_ID_CARD",
        identityConfirmed: true,
      }).valid,
    ).toBe(false);

    expect(
      validateGuardianHandover({
        passStatus: "APPROVED",
        validUntilIso: futureIso,
        expectedPickupPersonName: "Rajesh Sharma",
        verifiedPickupPersonName: "Unknown Visitor",
        verificationMethod: "GUARDIAN_ID_CARD",
        identityConfirmed: true,
      }).valid,
    ).toBe(false);

    expect(
      validateGuardianHandover({
        passStatus: "APPROVED",
        validUntilIso: futureIso,
        expectedPickupPersonName: "Rajesh Sharma",
        verifiedPickupPersonName: "rajesh sharma",
        verificationMethod: "OTP_VERIFICATION",
        identityConfirmed: true,
      }).valid,
    ).toBe(true);
  });

  it("computes night roll call honestly without auto-marking missing residents", () => {
    expect(hostelAttendanceSessionTypes).toContain("NIGHT");
    expect(hostelRoomTypes).toContain("DOUBLE_SHARING");
    expect(hostelLeaveCategories).toContain("MEDICAL_LEAVE");
    expect(hostelOutpassCategories).toContain("PARENT_PICKUP");
    expect(hostelHandoverVerificationMethods).toContain("OTP_VERIFICATION");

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

  it("validates building, floor, room, bed, check-in, checkout, attendance, visitor, mess, and ops schemas", () => {
    expect(() =>
      createHostelBuildingSchema.parse({ hostelId: HOSTEL_ID, code: "BLK-A", name: "Block A" }),
    ).not.toThrow();
    expect(() =>
      createHostelFloorSchema.parse({ hostelId: HOSTEL_ID, buildingId: BUILDING_ID, name: "Floor 1", sortOrder: 1 }),
    ).not.toThrow();
    expect(() =>
      updateHostelBedStatusSchema.parse({ bedId: BED_ID, status: "RESERVED", reason: "Fresh arrival" }),
    ).not.toThrow();
    expect(() =>
      hostelTransferSchema.parse({
        allocationId: ALLOC_ID,
        targetBedId: BED_ID,
        category: "ROOM_CHANGE",
        isTemporary: false,
        effectiveDate: "2026-12-23",
        reason: "Study group alignment",
        idempotencyKey: "xfer-00001",
      }),
    ).not.toThrow();
    expect(() =>
      hostelCheckInSchema.parse({
        allocationId: ALLOC_ID,
        documentsVerified: true,
        roomConditionOk: true,
        issuedItems: ["Key", "Mattress"],
        idempotencyKey: "checkin-0001",
      }),
    ).not.toThrow();
    expect(() =>
      hostelCheckoutClearanceSchema.parse({
        allocationId: ALLOC_ID,
        category: "SESSION_COMPLETION",
        roomInspected: true,
        bedConditionOk: true,
        keysReturned: true,
        itemsReturned: true,
        messCleared: true,
        accountsCleared: false,
        idempotencyKey: "checkout-0001",
      }),
    ).not.toThrow();
    expect(() =>
      hostelSessionAttendanceBatchSchema.parse({
        hostelId: HOSTEL_ID,
        sessionType: "NIGHT",
        attendanceDate: "2026-12-23",
        records: [{ allocationId: ALLOC_ID, status: "PRESENT", sourceMethod: "QR_SCAN" }],
        idempotencyKey: "att-batch-0001",
      }),
    ).not.toThrow();
    expect(() =>
      hostelVisitorCreateSchema.parse({
        hostelId: HOSTEL_ID,
        studentId: STUDENT_ID,
        visitorName: "Anil Kumar",
        category: "PARENT",
        purpose: "Monthly weekend check-in",
        expectedCheckoutAt: "2026-12-23T18:00:00Z",
        identityVerified: true,
        idempotencyKey: "vis-0001",
      }),
    ).not.toThrow();
    expect(() =>
      hostelMessMenuSchema.parse({
        hostelId: HOSTEL_ID,
        menuDate: "2026-12-23",
        mealType: "BREAKFAST",
        itemsText: "Poha, Milk, Banana",
        idempotencyKey: "menu-0001",
      }),
    ).not.toThrow();
    expect(() =>
      hostelMealAttendanceSchema.parse({
        hostelId: HOSTEL_ID,
        menuDate: "2026-12-23",
        mealType: "BREAKFAST",
        servedCount: 84,
        wastageKg: 1.5,
        idempotencyKey: "meal-0001",
      }),
    ).not.toThrow();
    expect(() =>
      hostelOperationalRecordSchema.parse({
        recordKind: "EMERGENCY",
        hostelId: HOSTEL_ID,
        category: "WATER_SUPPLY",
        locationLabel: "Block A Tank",
        description: "Pump pressure dropped",
        idempotencyKey: "emerg-0001",
      }),
    ).not.toThrow();
    expect(() =>
      hostelOperationalRecordSchema.parse({
        recordKind: "COMPLAINT",
        hostelId: HOSTEL_ID,
        studentId: STUDENT_ID,
        category: "SAFETY",
        confidential: true,
        concernsAssignedWarden: true,
        description: "Requires independent leadership review",
        idempotencyKey: "comp-0001",
      }),
    ).not.toThrow();
  });

  it("invalidates stale parent consent, prevents CSV formula injection, and enforces lock-screen privacy & offline boundaries", () => {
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

    expect(() =>
      assertRoomClearanceCompleted({ action: "CLEAR_ROOM", clearedByAuthorizedStaff: false }),
    ).toThrow();
    expect(() =>
      assertRoomClearanceCompleted({ action: "CLEAR_ROOM", clearedByAuthorizedStaff: true }),
    ).not.toThrow();

    expect(
      resolveComplaintEscalationTarget({ concernsAssignedWarden: true, priority: "NORMAL" }),
    ).toBe("PRINCIPAL_OR_BRANCH_ADMIN");

    expect(
      sanitizeHostelLockScreenNotification({
        category: "WELFARE",
        title: "Fever",
        body: "Rohan has fever",
      }).body,
    ).not.toContain("Rohan");
    expect(
      sanitizeHostelLockScreenNotification({
        category: "MEDICAL",
        title: "Clinic",
        body: "Student Aarav blood test",
      }).body,
    ).not.toContain("Aarav");

    expect(sanitizeCsvCell("=CMD('calc')")).toBe(`"'=CMD('calc')"`);
    expect(sanitizeCsvCell("@SUM(A1)")).toBe(`"'@SUM(A1)"`);
    const csv = buildHostelReportCsv({
      headers: ["Room", "Formula"],
      rows: [[ROOM_ID, "+1+1"]],
    });
    expect(csv).toContain(`"'+1+1"`);

    expect(isHostelActionAllowedOffline("ATTENDANCE_OBSERVATION")).toBe(true);
    expect(isHostelActionAllowedOffline("INSPECTION_DRAFT")).toBe(true);
    expect(isHostelActionAllowedOffline("APPROVE_LEAVE")).toBe(false);
    expect(isHostelActionAllowedOffline("ISSUE_OUTPASS")).toBe(false);
    expect(isHostelActionAllowedOffline("RELEASE_STUDENT")).toBe(false);
  });
});
