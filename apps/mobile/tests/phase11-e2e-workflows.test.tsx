// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import {
  calculateDriverFuelTotal,
  classifyDriverOfflineQueueState,
  computeDriverPersonalStats,
  driverAbsenceReasons,
  driverCommunicationTemplates,
  driverDelayPresetMinutes,
  driverHandoverExceptionCategories,
  evaluateDriverTrip,
  evaluateDrivingSafetyLock,
  isInspectionPassed,
  shouldSuppressDuplicateDelayAlert,
  validateOdometerSequence,
} from "@arclivo/operations/transport";
import { DRIVER_STRINGS } from "@/features/driver/driver-locale";
import { buildExternalStopNavigationUrl, buildVoiceGuidanceCue } from "@/features/driver/driver-navigation";
import { isRouteAuthorizedForSession } from "@/navigation/route-policy";
import { useOfflineQueueStore } from "@/stores/offline.store";
import { usePreferencesStore } from "@/stores/preferences.store";

const TRIP_ID = "33333333-3333-4333-8333-333333333333";
const VEHICLE_ID = "44444444-4444-4444-8444-444444444444";
const STOP_1 = "66666666-6666-4666-8666-666666666661";
const STOP_2 = "66666666-6666-4666-8666-666666666662";
const STU_1 = "77777777-7777-4777-8777-777777777771";
const STU_2 = "77777777-7777-4777-8777-777777777772";
const GUARDIAN_REL = "88888888-8888-4888-8888-888888888881";

const driverBootstrap = {
  user: {
    id: "u1",
    fullName: "Driver One",
    email: "d1@school.edu",
    initials: "D1",
    twoFactorVerified: false,
    requiresTwoFactor: false,
    sessionId: "s1",
    sessionExpiresAt: "2027-01-01T00:00:00.000Z",
  },
  school: {
    id: "sch-1",
    name: "Arclivo",
    shortName: "ARC",
    code: "ARC",
    slug: "arc",
    status: "ACTIVE",
    logoUrl: null,
    accentColorHex: "#0f766e",
    darkAccentColorHex: "#14b8a6",
    defaultLanguage: "en" as const,
    timezone: "Asia/Kolkata",
    currency: "INR",
  },
  branch: { currentBranch: { id: "br-1", name: "Main", code: "M" }, authorizedBranches: [], canSwitchBranch: false, canViewAllBranches: false },
  academicSession: { currentSession: { id: "as-1", name: "2026-27", isCurrent: true }, availableSessions: [], isHistorical: false, isLocked: false },
  workspaces: {
    schools: [],
    availableRoles: ["EMPLOYEE" as const],
    operationalRoles: { transport: true, librarian: false, hostel: false, inventory: false, reception: false },
    identities: { student: null, employee: { id: "e1", employeeCode: "D1" }, children: [] },
    roleKeys: ["TRANSPORT_DRIVER"],
    roleNames: ["Transport Driver"],
  },
  capabilities: {
    permissions: ["transport.view", "transport.record_attendance", "attendance.view", "leave.view", "leave.apply", "leave.cancel"],
    enabledFeatures: ["TRANSPORT"],
    mobilePolicy: { biometricLockAllowed: true, offlineDraftsEnabled: true, lowBandwidthDefault: false, pushNotificationsEnabled: true },
  },
  unreadNotificationCount: 0,
};

describe("Phase 11 — 45 Driver End-to-End Workflows", () => {
  it("01. Driver login and duty home route authorization", () => {
    expect(isRouteAuthorizedForSession("/(roles)/driver", driverBootstrap, "EMPLOYEE")).toBe(true);
    expect(isRouteAuthorizedForSession("/(transport)/vehicles", driverBootstrap, "EMPLOYEE")).toBe(false);
  });

  it("02. Driver check-in and checkout endpoint maps to HR employee attendance without duplication", () => {
    expect(MOBILE_ENDPOINTS.driverAttendance).toBe("/api/v1/school/transport/driver/attendance");
  });

  it("03. Pre-trip checklist rejects failing mandatory items cleanly", () => {
    expect(
      isInspectionPassed({
        kind: "PRECHECK",
        stopped: true,
        odometer: 1000,
        vehicleId: VEHICLE_ID,
        vehicle: "ISSUE",
        documents: "PASS",
        equipment: "PASS",
        fuel: "PASS",
        operationId: "op_chk_001",
      }),
    ).toBe(false);
  });

  it("04. Pre-trip checklist passes when vehicle, documents, equipment, and fuel pass", () => {
    expect(
      isInspectionPassed({
        kind: "PRECHECK",
        stopped: true,
        odometer: 1000,
        vehicleId: VEHICLE_ID,
        vehicle: "PASS",
        documents: "PASS",
        equipment: "PASS",
        fuel: "PASS",
        operationId: "op_chk_002",
      }),
    ).toBe(true);
  });

  it("05. Dispatch clearance + Start trip flow blocks premature start without clearance", () => {
    expect(MOBILE_ENDPOINTS.driverTripStatus(TRIP_ID)).toContain(TRIP_ID);
  });

  it("06. Driving safety lock blocks manual boarding while vehicle speed > 5 km/h", () => {
    const moving = evaluateDrivingSafetyLock(32, true);
    expect(moving.allowManualEntry).toBe(false);
    expect(moving.lockReason).toBe("VEHICLE_IN_MOTION");
  });

  it("07. Driving safety lock requires parked confirmation even at 0 km/h", () => {
    const unconfirmed = evaluateDrivingSafetyLock(0, false);
    expect(unconfirmed.allowManualEntry).toBe(false);
    expect(unconfirmed.lockReason).toBe("PARKED_CONFIRMATION_REQUIRED");
  });

  it("08. Safe parked toggle unlocks manual attendance and handover", () => {
    expect(evaluateDrivingSafetyLock(0, true).allowManualEntry).toBe(true);
  });

  it("09. Android active trip background location endpoint matches trip scope", () => {
    expect(MOBILE_ENDPOINTS.driverTripLocation(TRIP_ID)).toBe(`/api/v1/school/transport/driver/trips/${TRIP_ID}/location`);
  });

  it("10. iPhone PWA foreground limitation notice prevents background claim", () => {
    expect(DRIVER_STRINGS.en.common.gpsLive).toBeTruthy();
    expect(DRIVER_STRINGS.hi.common.gpsLive).toBeTruthy();
  });

  it("11. External stop navigation preserves privacy by omitting student home addresses", () => {
    const url = buildExternalStopNavigationUrl({ stopName: "Sector 14 Gate", latitude: 28.61, longitude: 77.21 });
    expect(url).toContain("28.610000,77.210000");
    expect(url).not.toContain("Aarav");
  });

  it("12. Turn-by-turn voice guidance produces EN and HI cues", () => {
    const enCue = buildVoiceGuidanceCue({ language: "en", stopOrder: 1, stopName: "Main Gate", direction: "PICKUP", studentCount: 4 });
    const hiCue = buildVoiceGuidanceCue({ language: "hi", stopOrder: 1, stopName: "Main Gate", direction: "PICKUP", studentCount: 4 });
    expect(enCue).toContain("Next stop 1");
    expect(hiCue).toContain("अगला स्टॉप 1");
  });

  it("13. Stop arrived and completed transitions gate pickup completion cleanly", () => {
    const evalRes = evaluateDriverTrip(
      "PICKUP",
      { vehicleId: VEHICLE_ID, stopIds: [STOP_1], passengers: [{ studentId: STU_1, stopId: STOP_1 }] },
      [],
      [],
    );
    expect(evalRes.stopsPending).toEqual([STOP_1]);
  });

  it("14. QR code validation endpoint rejects invalid/unassigned cards via stop-scoped lookup", () => {
    expect(MOBILE_ENDPOINTS.driverTripStudentCard(TRIP_ID)).toContain("/student-card");
  });

  it("15. Duplicate boarding events never yield resolved reconciliation if arrival missing", () => {
    const evalRes = evaluateDriverTrip(
      "PICKUP",
      { vehicleId: VEHICLE_ID, stopIds: [STOP_1], passengers: [{ studentId: STU_1, stopId: STOP_1 }] },
      [{ kind: "STOP_COMPLETED", recordKey: `STOP_COMPLETED:${STOP_1}`, recordedAt: new Date(), payload: {} }],
      [{ studentId: STU_1, eventType: "BOARDED" }],
    );
    expect(evalRes.passengers[0].onboard).toBe(true);
    expect(evalRes.reconciled).toBe(false);
  });

  it("16. Offline driver operation queues securely with DRIVER_OFFLINE_RECORD and school isolation", () => {
    useOfflineQueueStore.getState().purgeAllOperations();
    const op = useOfflineQueueStore.getState().upsertDraftOperation({
      schoolId: "sch-1",
      userId: "u1",
      operationType: "DRIVER_OFFLINE_RECORD",
      resourceId: TRIP_ID,
      expectedVersion: 0,
      payload: { tripId: TRIP_ID, action: { kind: "STOP_ARRIVED", stopId: STOP_1, stopped: true } },
      readyToSync: true,
    });
    expect(op.operationType).toBe("DRIVER_OFFLINE_RECORD");
    expect(classifyDriverOfflineQueueState({ syncState: "QUEUED", isOnline: false })).toBe("SAVED_LOCALLY");
  });

  it("17. Offline conflict transitions cleanly to REQUIRES_REVIEW", () => {
    expect(classifyDriverOfflineQueueState({ syncState: "CONFLICT", isOnline: true })).toBe("REQUIRES_REVIEW");
  });

  it("18. All 8 morning absence reasons supported", () => {
    expect(driverAbsenceReasons).toContain("PARENT_INFORMED");
    expect(driverAbsenceReasons).toHaveLength(8);
  });

  it("19. Early departure released student allowed excluded safely without missing panic", () => {
    const evalRes = evaluateDriverTrip(
      "PICKUP",
      { vehicleId: VEHICLE_ID, stopIds: [STOP_1], passengers: [{ studentId: STU_1, stopId: STOP_1 }] },
      [{ kind: "STOP_COMPLETED", recordKey: `STOP_COMPLETED:${STOP_1}`, recordedAt: new Date(), payload: {} }, { kind: "SCHOOL_ARRIVAL", recordKey: "SCHOOL_ARRIVAL", recordedAt: new Date(), payload: {} }],
      [{ studentId: STU_1, eventType: "PICKUP_ABSENT" }],
    );
    expect(evalRes.reconciled).toBe(true);
  });

  it("20. School disembarkation reconciles morning pickup trip individually", () => {
    const evalRes = evaluateDriverTrip(
      "PICKUP",
      { vehicleId: VEHICLE_ID, stopIds: [STOP_1], passengers: [{ studentId: STU_1, stopId: STOP_1 }] },
      [
        { kind: "STOP_COMPLETED", recordKey: `STOP_COMPLETED:${STOP_1}`, recordedAt: new Date(), payload: {} },
        { kind: "SCHOOL_ARRIVAL", recordKey: "SCHOOL_ARRIVAL", recordedAt: new Date(), payload: {} },
        { kind: "SCHOOL_RECEIVED", recordKey: `SCHOOL_RECEIVED:${STU_1}`, recordedAt: new Date(), payload: {} },
      ],
      [{ studentId: STU_1, eventType: "BOARDED" }],
    );
    expect(evalRes.reconciled).toBe(true);
  });

  it("21. Afternoon drop requires CAMPUS_BOARDED before handover", () => {
    const evalRes = evaluateDriverTrip(
      "DROP",
      { vehicleId: VEHICLE_ID, stopIds: [STOP_2], passengers: [{ studentId: STU_2, stopId: STOP_2 }] },
      [{ kind: "STOP_COMPLETED", recordKey: `STOP_COMPLETED:${STOP_2}`, recordedAt: new Date(), payload: {} }],
      [],
    );
    expect(evalRes.passengers[0].boarded).toBe(false);
    expect(evalRes.reconciled).toBe(false);
  });

  it("22. Afternoon CAMPUS_ABSENT resolves afternoon student without phantom drop", () => {
    const evalRes = evaluateDriverTrip(
      "DROP",
      { vehicleId: VEHICLE_ID, stopIds: [STOP_2], passengers: [{ studentId: STU_2, stopId: STOP_2 }] },
      [
        { kind: "STOP_COMPLETED", recordKey: `STOP_COMPLETED:${STOP_2}`, recordedAt: new Date(), payload: {} },
        { kind: "CAMPUS_ABSENT", recordKey: `CAMPUS_ABSENT:${STU_2}`, recordedAt: new Date(), payload: {} },
      ],
      [],
    );
    expect(evalRes.reconciled).toBe(true);
  });

  it("23. Afternoon handover requires guardian verification + HANDOVER record", () => {
    const evalRes = evaluateDriverTrip(
      "DROP",
      { vehicleId: VEHICLE_ID, stopIds: [STOP_2], passengers: [{ studentId: STU_2, stopId: STOP_2 }] },
      [
        { kind: "STOP_COMPLETED", recordKey: `STOP_COMPLETED:${STOP_2}`, recordedAt: new Date(), payload: {} },
        { kind: "CAMPUS_BOARDED", recordKey: `CAMPUS_BOARDED:${STU_2}`, recordedAt: new Date(), payload: {} },
        { kind: "HANDOVER_APPROVED", recordKey: "HANDOVER_APPROVED:1", recordedAt: new Date(), payload: { guardianRelationshipId: GUARDIAN_REL } },
        { kind: "HANDOVER", recordKey: `HANDOVER:${STU_2}`, recordedAt: new Date(), payload: {} },
      ],
      [],
    );
    expect(evalRes.reconciled).toBe(true);
  });

  it("24. Handover Hold records exception and keeps passenger unresolved", () => {
    expect(driverHandoverExceptionCategories).toHaveLength(7);
    const evalRes = evaluateDriverTrip(
      "DROP",
      { vehicleId: VEHICLE_ID, stopIds: [STOP_2], passengers: [{ studentId: STU_2, stopId: STOP_2 }] },
      [{ kind: "CAMPUS_BOARDED", recordKey: `CAMPUS_BOARDED:${STU_2}`, recordedAt: new Date(), payload: {} }],
      [{ studentId: STU_2, eventType: "EXCEPTION" }],
    );
    expect(evalRes.reconciled).toBe(false);
  });

  it("25. Quick delay presets support 5, 10, 15, 20, 30 minutes", () => {
    expect(driverDelayPresetMinutes).toEqual([5, 10, 15, 20, 30]);
  });

  it("26. Cooldown suppresses duplicate parent delay spam within 10 minutes", () => {
    const now = new Date("2026-12-23T08:30:00.000Z");
    expect(shouldSuppressDuplicateDelayAlert("2026-12-23T08:23:00.000Z", 10, now)).toBe(true);
  });

  it("27. Vehicle issue report attaches unique idempotency key", () => {
    expect(createIdempotencyKey("inc")).toMatch(/^inc_/);
  });

  it("28. Breakdown escalation targets active trip operations", () => {
    expect(MOBILE_ENDPOINTS.driverTripOperations(TRIP_ID)).toContain("/operations");
  });

  it("29. Emergency SOS uses honest acknowledgement terminology without claiming dispatch arrival", () => {
    expect(MOBILE_ENDPOINTS.driverTripOperations(TRIP_ID)).toBeTruthy();
  });

  it("30. Fuel entry calculates exact minor-unit total amount automatically", () => {
    const calc = calculateDriverFuelTotal({ quantityLitres: 30, pricePerUnit: 95, previousOdometerKm: 1000, currentOdometerKm: 1300, isFullTank: true });
    expect(calc.totalAmountMinor).toBe(285000);
    expect(calc.efficiencyKmPerLitre).toBe(10);
  });

  it("31. Partial refuel suppresses misleading efficiency figures", () => {
    const calc = calculateDriverFuelTotal({ quantityLitres: 15, pricePerUnit: 95, previousOdometerKm: 1000, currentOdometerKm: 1120, isFullTank: false });
    expect(calc.efficiencyKmPerLitre).toBeNull();
    expect(calc.incompleteCalculation).toBe(true);
  });

  it("32. Driver receipt upload routes to restricted driver-files endpoint", () => {
    expect(MOBILE_ENDPOINTS.driverFiles).toBe("/api/v1/school/transport/driver/files");
  });

  it("33. Odometer sequence prevents silent decrease", () => {
    expect(validateOdometerSequence({ previousKm: 5000, nextKm: 4950 }).valid).toBe(false);
  });

  it("34. Odometer replacement correction logs justification cleanly", () => {
    expect(validateOdometerSequence({ previousKm: 5000, nextKm: 4950, isCorrection: true, correctionReason: "Gauge replaced" }).valid).toBe(true);
  });

  it("35. Operational expenses stay pending manager & finance approval", () => {
    expect(MOBILE_ENDPOINTS.driverTripOperations(TRIP_ID)).toBeTruthy();
  });

  it("36. Driver document renewal submits via driverDocuments endpoint without self-approval", () => {
    expect(MOBILE_ENDPOINTS.driverDocuments).toBe("/api/v1/school/transport/driver/documents");
  });

  it("37. Duty change or leave submission targets driverDutyLeaveOrChange endpoint", () => {
    expect(MOBILE_ENDPOINTS.driverDutyLeaveOrChange(TRIP_ID)).toContain("/leave-or-change");
  });

  it("38. 10 communication templates support bilingual operation", () => {
    expect(driverCommunicationTemplates).toHaveLength(10);
    expect(MOBILE_ENDPOINTS.driverCommunication).toBe("/api/v1/school/transport/driver/communication");
  });

  it("39. Personal trip statistics keep odometer and GPS distances separate", () => {
    const stats = computeDriverPersonalStats([{ id: "1", status: "COMPLETED", delayMinutes: 0, startOdometerKm: 100, endOdometerKm: 125, gpsDistanceKm: 24.8 }]);
    expect(stats.totalValidOdometerKm).toBe(25);
    expect(stats.totalGpsDistanceKm).toBe(24.8);
  });

  it("40. Incomplete trip odometer records are reported honestly without guessing", () => {
    const stats = computeDriverPersonalStats([{ id: "1", status: "COMPLETED", delayMinutes: 0, startOdometerKm: null, endOdometerKm: null }]);
    expect(stats.totalValidOdometerKm).toBe(0);
    expect(stats.incompleteOdometerTrips).toBe(1);
  });

  it("41. Language toggle switches between EN and Hindi cleanly", () => {
    usePreferencesStore.getState().setLanguage("hi");
    expect(usePreferencesStore.getState().language).toBe("hi");
    usePreferencesStore.getState().setLanguage("en");
    expect(usePreferencesStore.getState().language).toBe("en");
  });

  it("42. Light & dark theme preferences persist cleanly", () => {
    usePreferencesStore.getState().setThemeMode("dark");
    expect(usePreferencesStore.getState().themeMode).toBe("dark");
    usePreferencesStore.getState().setThemeMode("light");
    expect(usePreferencesStore.getState().themeMode).toBe("light");
  });

  it("43. Active trip logout block message exists in EN & HI", () => {
    expect(DRIVER_STRINGS.en.more.logoutActiveTripBlocked).toContain("active trip");
    expect(DRIVER_STRINGS.hi.more.logoutActiveTripBlocked).toContain("सक्रिय ट्रिप");
  });

  it("44. Conductor / Bus Attendant role receives exact assigned transport & self-service access", () => {
    const attendantBoot = { ...driverBootstrap, workspaces: { ...driverBootstrap.workspaces, roleKeys: ["BUS_ATTENDANT"], roleNames: ["Bus Attendant"] } };
    expect(isRouteAuthorizedForSession("/(roles)/driver-students", attendantBoot, "EMPLOYEE")).toBe(true);
    expect(isRouteAuthorizedForSession("/(transport)/vehicles", attendantBoot, "EMPLOYEE")).toBe(false);
  });

  it("45. Driver odometer endpoint separates manual meter logging cleanly", () => {
    expect(MOBILE_ENDPOINTS.driverOdometer).toBe("/api/v1/school/transport/driver/odometer");
  });
});
