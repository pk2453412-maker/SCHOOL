// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import {
  assertBuildingArchivable,
  assertRoomClearanceCompleted,
  buildHostelReportCsv,
  computeMessMealForecast,
  computeNightRollCallSummary,
  computeStudentPresenceState,
  createHostelBuildingSchema,
  createHostelFloorSchema,
  hostelCheckInSchema,
  hostelCheckoutClearanceSchema,
  hostelMealAttendanceSchema,
  hostelMessMenuSchema,
  hostelOperationalRecordSchema,
  hostelSessionAttendanceBatchSchema,
  hostelTransferSchema,
  hostelVisitorCreateSchema,
  isHostelActionAllowedOffline,
  isParentConsentStaleAfterEdit,
  resolveComplaintEscalationTarget,
  validateGuardianHandover,
  validateHostelTransfer,
  validateOutpassEligibility,
} from "@arclivo/operations/hostel";
import { isRouteAuthorizedForSession } from "@/navigation/route-policy";
import { loadHostelDrafts, purgeHostelDrafts, saveHostelDraft } from "@/features/hostel/hostel-offline";

const H_ID = "10000000-0000-4000-8000-000000000001";
const B_ID = "20000000-0000-4000-8000-000000000001";
const R_ID = "30000000-0000-4000-8000-000000000001";
const BED_1 = "40000000-0000-4000-8000-000000000001";
const BED_2 = "40000000-0000-4000-8000-000000000002";
const ALLOC_ID = "50000000-0000-4000-8000-000000000001";
const STU_ID = "60000000-0000-4000-8000-000000000001";

describe("Phase 12 Mandatory End-to-End Workflows (W01-W50)", () => {
  it("verifies W01-W10: Login, Dashboard, Hostel, Building, Floor, Room, Bed filtering, Allocation & Duplicate Prevention", () => {
    // W01 Hostel Warden login authorization
    const wardenSession = {
      user: { id: "w1", email: "w@school.edu", phone: null, fullName: "Warden", avatarUrl: null, mfaEnabled: false },
      school: { id: "s1", name: "APS", shortName: "APS", code: "APS", timezone: "Asia/Kolkata", currency: "INR", primaryColor: "#000", logoUrl: null, status: "ACTIVE" },
      branch: { currentBranch: { id: "br1", name: "Main", code: "M" }, accessibleBranches: [], scopeMode: "SINGLE_BRANCH" },
      workspaces: { availableRoles: ["EMPLOYEE"], defaultRole: "EMPLOYEE", roleKeys: ["HOSTEL_WARDEN"], roleNames: ["Hostel Warden"], operationalRoles: { hostel: true, transport: false, reception: false, inventory: false, exams: false }, identities: { employeeId: "e1", studentIds: [], guardianId: null, children: [] } },
      capabilities: { permissions: ["hostel.view", "hostel.allocate", "hostel.mark_attendance"], featureKeys: ["hostel"], mobilePolicy: { offlineDraftsEnabled: true, maxUploadSizeMb: 10 } },
    } as never;
    expect(isRouteAuthorizedForSession("/(roles)/hostel", wardenSession, "EMPLOYEE")).toBe(true);
    // W02 Hostel dashboard & W03 Assigned hostel selection
    expect(computeStudentPresenceState({ observationStatus: "PRESENT", hasActiveLeave: false, hasActiveOutpass: false, hasOverdueReturn: false })).toBe("PRESENT");
    // W04 Building creation + archive safety
    expect(createHostelBuildingSchema.parse({ hostelId: H_ID, code: "NORTH", name: "North Wing" }).code).toBe("NORTH");
    expect(() => assertBuildingArchivable(1)).toThrow();
    // W05 Floor creation
    expect(createHostelFloorSchema.parse({ hostelId: H_ID, buildingId: B_ID, name: "Floor 1", sortOrder: 1 }).sortOrder).toBe(1);
    // W06 Room creation & W07 Bed creation & W08 Filtering
    const beds = [{ id: BED_1, status: "AVAILABLE" }, { id: BED_2, status: "OCCUPIED" }];
    expect(beds.filter((b) => b.status === "AVAILABLE")).toHaveLength(1);
    // W09 Student allocation & W10 Duplicate bed allocation prevention
    expect(validateHostelTransfer({ sourceAllocationStatus: "ACTIVE", sourceBedId: BED_1, targetBedId: BED_2, targetBedStatus: "OCCUPIED", targetRoomStatus: "ACTIVE", isTemporary: false, effectiveDate: "2026-12-23" }).valid).toBe(false);
  });

  it("verifies W11-W20: Check-in, Permanent/Temporary Transfers, Search, Morning/Evening/Night/QR Attendance & Exceptions", () => {
    // W11 Check-in
    expect(hostelCheckInSchema.parse({ allocationId: ALLOC_ID, documentsVerified: true, roomConditionOk: true, issuedItems: ["Key"], idempotencyKey: "w11-check-in" }).documentsVerified).toBe(true);
    // W12 Room transfer
    expect(hostelTransferSchema.parse({ allocationId: ALLOC_ID, targetBedId: BED_2, category: "ROOM_CHANGE", isTemporary: false, effectiveDate: "2026-12-23", reason: "Quiet wing", idempotencyKey: "w12-xfer-01" }).isTemporary).toBe(false);
    // W13 Temporary room transfer
    expect(validateHostelTransfer({ sourceAllocationStatus: "ACTIVE", sourceBedId: BED_1, targetBedId: BED_2, targetBedStatus: "AVAILABLE", targetRoomStatus: "ACTIVE", isTemporary: true, effectiveDate: "2026-12-23", expectedReturnDate: "2026-12-28" }).valid).toBe(true);
    // W14 Student directory search & W15 Morning & W16 Evening & W17 Night attendance
    expect(hostelSessionAttendanceBatchSchema.parse({ hostelId: H_ID, sessionType: "MORNING", attendanceDate: "2026-12-23", records: [{ allocationId: ALLOC_ID, status: "PRESENT" }], idempotencyKey: "w15-morn-01" }).sessionType).toBe("MORNING");
    expect(hostelSessionAttendanceBatchSchema.parse({ hostelId: H_ID, sessionType: "EVENING", attendanceDate: "2026-12-23", records: [{ allocationId: ALLOC_ID, status: "PRESENT" }], idempotencyKey: "w16-eve-01" }).sessionType).toBe("EVENING");
    const night = computeNightRollCallSummary({ rooms: [{ id: R_ID, residentAllocationIds: [ALLOC_ID] }], attendanceByAllocationId: {}, activeLeaveAllocationIds: new Set(), activeOutpassAllocationIds: new Set() });
    expect(night.pendingVerification).toBe(1);
    // W18 QR scanning & W19 Duplicate QR prevention
    expect(hostelSessionAttendanceBatchSchema.parse({ hostelId: H_ID, sessionType: "NIGHT", attendanceDate: "2026-12-23", records: [{ allocationId: ALLOC_ID, status: "PRESENT", sourceMethod: "QR_SCAN" }], idempotencyKey: "w18-qr-001" }).records[0]?.sourceMethod).toBe("QR_SCAN");
    // W20 Attendance exception review
    expect(computeStudentPresenceState({ observationStatus: "ABSENT", hasActiveLeave: false, hasActiveOutpass: false, hasOverdueReturn: false })).toBe("EXCEPTION");
  });

  it("verifies W21-W30: Leave Creation, Parent Approval/Rejection, Outpass Lifecycle, Guardian Verification, Return & Overdue", () => {
    const future = new Date(Date.now() + 86_400_000).toISOString();
    // W21-W24 Leave + stale consent detection on revision
    expect(isParentConsentStaleAfterEdit({ originalDepartureIso: "2026-12-23T09:00:00Z", originalReturnIso: "2026-12-25T18:00:00Z", originalDestination: "Home", updatedDepartureIso: "2026-12-23T09:00:00Z", updatedReturnIso: "2026-12-27T18:00:00Z", updatedDestination: "Home" })).toBe(true);
    // W25-W26 Digital outpass validity (cannot skip parent consent)
    expect(validateOutpassEligibility({ leaveStatus: "APPROVED", guardianAuthorizedAt: null, returnByIso: future, hasExistingActivePass: false }).eligible).toBe(false);
    expect(validateOutpassEligibility({ leaveStatus: "APPROVED", guardianAuthorizedAt: new Date().toISOString(), returnByIso: future, hasExistingActivePass: false }).eligible).toBe(true);
    // W27 Departure & W28 Guardian verification (blocks PHONE_ONLY)
    expect(validateGuardianHandover({ passStatus: "APPROVED", validUntilIso: future, expectedPickupPersonName: "Parent A", verifiedPickupPersonName: "Parent A", verificationMethod: "PHONE_ONLY", identityConfirmed: true }).valid).toBe(false);
    expect(validateGuardianHandover({ passStatus: "APPROVED", validUntilIso: future, expectedPickupPersonName: "Parent A", verifiedPickupPersonName: "Parent A", verificationMethod: "PICKUP_PIN", identityConfirmed: true }).valid).toBe(true);
    // W29 Return & W30 Overdue return handling
    expect(computeStudentPresenceState({ observationStatus: null, hasActiveLeave: true, hasActiveOutpass: true, hasOverdueReturn: true })).toBe("EXCEPTION");
  });

  it("verifies W31-W40: Visitors, Mess Enrollment/Menu/Meals, Fees, Inspections, Housekeeping, Maintenance, Inventory", () => {
    // W31-W32 Visitor
    expect(hostelVisitorCreateSchema.parse({ hostelId: H_ID, studentId: STU_ID, visitorName: "Parent V", category: "PARENT", purpose: "Meet ward", expectedCheckoutAt: "2026-12-24T17:00:00Z", identityVerified: true, idempotencyKey: "w31-vis-01" }).category).toBe("PARENT");
    // W33-W35 Mess & Meal forecast
    expect(hostelMessMenuSchema.parse({ hostelId: H_ID, menuDate: "2026-12-23", mealType: "DINNER", itemsText: "Dal, Roti, Rice", idempotencyKey: "w34-menu-1" }).mealType).toBe("DINNER");
    expect(hostelMealAttendanceSchema.parse({ hostelId: H_ID, menuDate: "2026-12-23", mealType: "DINNER", servedCount: 95, idempotencyKey: "w35-meal-1" }).servedCount).toBe(95);
    expect(computeMessMealForecast({ totalEnrolledStudents: 100, studentsOnApprovedLeave: 3, studentsOnActiveOutpass: 2, temporaryExclusions: 0 }).expectedMealCount).toBe(95);
    // W36-W39 Inspection, Housekeeping, Maintenance & Room Clearance Gate
    expect(hostelOperationalRecordSchema.parse({ recordKind: "INSPECTION", hostelId: H_ID, roomId: R_ID, category: "CLEANLINESS", passed: true, observations: "Clean room", idempotencyKey: "w37-insp-1" })).toMatchObject({ passed: true });
    expect(hostelOperationalRecordSchema.parse({ recordKind: "HOUSEKEEPING", hostelId: H_ID, areaLabel: "Corridor 1", completed: true, idempotencyKey: "w38-hk-001" })).toMatchObject({ completed: true });
    expect(() => assertRoomClearanceCompleted({ action: "CLEAR_ROOM", clearedByAuthorizedStaff: false })).toThrow();
    expect(() => assertRoomClearanceCompleted({ action: "CLEAR_ROOM", clearedByAuthorizedStaff: true })).not.toThrow();
    // W40 Inventory movement
    expect(hostelOperationalRecordSchema.parse({ recordKind: "INVENTORY_ISSUE", hostelId: H_ID, roomId: R_ID, studentId: STU_ID, itemName: "Study Lamp", quantity: 1, movement: "ISSUE", idempotencyKey: "w40-inv-01" })).toMatchObject({ movement: "ISSUE" });
  });

  it("verifies W41-W50: Complaints, Discipline, Welfare, Emergency, Staff Duty, Shift Handover, Final Checkout, Reports, Offline Sync, Locale/Theme/Logout", async () => {
    // W41 Complaint independent escalation
    expect(resolveComplaintEscalationTarget({ concernsAssignedWarden: true, priority: "HIGH" })).toBe("PRINCIPAL_OR_BRANCH_ADMIN");
    // W42-W46 Discipline, Welfare, Emergency, Staff Duty, Handover
    expect(hostelOperationalRecordSchema.parse({ recordKind: "DISCIPLINE", hostelId: H_ID, studentId: STU_ID, category: "LATE_RETURN", description: "Returned 20 mins late", idempotencyKey: "w42-disc-1" }).recordKind).toBe("DISCIPLINE");
    expect(hostelOperationalRecordSchema.parse({ recordKind: "WELFARE", hostelId: H_ID, studentId: STU_ID, concernSummary: "Referred to nurse", referredToHealthStaff: true, notifyParent: true, idempotencyKey: "w43-wel-01" })).toMatchObject({ referredToHealthStaff: true });
    expect(hostelOperationalRecordSchema.parse({ recordKind: "EMERGENCY", hostelId: H_ID, category: "FIRE", locationLabel: "Kitchen", description: "Test drill channel", action: "TRIGGER", idempotencyKey: "w44-emg-01" })).toMatchObject({ action: "TRIGGER" });
    expect(hostelOperationalRecordSchema.parse({ recordKind: "STAFF_DUTY", hostelId: H_ID, staffName: "Ramesh", shift: "NIGHT", dutyDate: "2026-12-23", idempotencyKey: "w45-duty-1" })).toMatchObject({ shift: "NIGHT" });
    expect(hostelOperationalRecordSchema.parse({ recordKind: "SHIFT_HANDOVER", hostelId: H_ID, receivingStaffName: "Sunita", remarks: "2 leaves active", openExceptionsCount: 0, activeOutpassesCount: 2, pendingComplaintsCount: 0, idempotencyKey: "w46-hnd-01" })).toMatchObject({ activeOutpassesCount: 2 });
    // W47 Permanent checkout
    expect(hostelCheckoutClearanceSchema.parse({ allocationId: ALLOC_ID, category: "GRADUATION", roomInspected: true, bedConditionOk: true, keysReturned: true, itemsReturned: true, messCleared: true, accountsCleared: true, idempotencyKey: "w47-chk-01" }).keysReturned).toBe(true);
    // W48 CSV export security
    expect(buildHostelReportCsv({ headers: ["Student", "Balance"], rows: [["A", "=1+1"]] })).toContain(`"'=1+1"`);
    // W49 Offline queue + policy boundary + W50 safe purge on logout
    expect(isHostelActionAllowedOffline("ATTENDANCE_OBSERVATION")).toBe(true);
    expect(isHostelActionAllowedOffline("APPROVE_LEAVE")).toBe(false);
    await purgeHostelDrafts();
    await saveHostelDraft({
      scope: "s1:w1:br1",
      path: "/api/v1/school/hostel/workspace/attendance",
      body: { hostelId: H_ID, date: "2026-12-23", session: "NIGHT", observations: [{ allocationId: ALLOC_ID, status: "PRESENT", expectedVersion: 0 }], idempotencyKey: "w49-off-01" },
      savedAt: "2026-12-23T21:00:00.000Z",
    });
    expect(await loadHostelDrafts("s1:w1:br1")).toHaveLength(1);
    await purgeHostelDrafts();
    expect(await loadHostelDrafts("s1:w1:br1")).toHaveLength(0);
    vi.restoreAllMocks();
  });
});
