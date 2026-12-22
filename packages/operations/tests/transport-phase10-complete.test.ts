import { describe, expect, it } from "vitest";
import {
  calculateFuelLogMetrics,
  canTransitionExtendedTripStatus,
  classifyDocumentExpiryBucket,
  classifyTelemetryFreshness,
  createEmergencyAlertSchema,
  createFuelLogSchema,
  createIncidentReportSchema,
  createMaintenanceRecordSchema,
  createTransportComplaintSchema,
  createTransportRequestSchema,
  createTransportVehicleExtendedSchema,
  defaultPreTripChecklistTemplate,
  evaluatePreTripChecklistReadiness,
  getVehicleStatusUiColor,
  reconcileFullTripPassengers,
  sanitizeLockScreenNotification,
  shouldDeduplicateNotification,
  validateMaintenanceLifecycleTransition,
  validateRouteStopTimetable,
} from "../src/transport/index";

describe("Phase 10 Complete Transport Domain Workflows", () => {
  it("computes fuel cost, distance, km/L, and cost/km accurately for full-tank refills", () => {
    const res = calculateFuelLogMetrics({
      quantityLitres: 50,
      pricePerUnit: 90,
      previousOdometerKm: 12000,
      currentOdometerKm: 12350,
      isFullTank: true,
      isPartialRefuel: false,
    });
    expect(res.totalAmountMinor).toBe(450000);
    expect(res.distanceKm).toBe(350);
    expect(res.fuelEfficiencyKmPerLitre).toBe(7);
    expect(res.costPerKmMinor).toBe(Math.round(450000 / 350));
    expect(res.calculationStatus).toBe("COMPUTED");
    expect(res.anomalyFlag).toBe(false);
  });

  it("defers fuel efficiency calculation for partial refuels and missing/zero odometers without misleading metrics", () => {
    const partial = calculateFuelLogMetrics({
      quantityLitres: 20,
      pricePerUnit: 95,
      previousOdometerKm: 12350,
      currentOdometerKm: 12450,
      isFullTank: false,
      isPartialRefuel: true,
    });
    expect(partial.calculationStatus).toBe("PARTIAL_REFUEL_DEFERRED");
    expect(partial.fuelEfficiencyKmPerLitre).toBeNull();
    expect(partial.costPerKmMinor).toBeNull();

    const missingOdo = calculateFuelLogMetrics({
      quantityLitres: 20,
      pricePerUnit: 95,
      previousOdometerKm: null,
      currentOdometerKm: 12450,
      isFullTank: true,
      isPartialRefuel: false,
    });
    expect(missingOdo.calculationStatus).toBe("MISSING_ODOMETER");
    expect(missingOdo.fuelEfficiencyKmPerLitre).toBeNull();

    const zeroDelta = calculateFuelLogMetrics({
      quantityLitres: 20,
      pricePerUnit: 95,
      previousOdometerKm: 12450,
      currentOdometerKm: 12450,
      isFullTank: true,
      isPartialRefuel: false,
    });
    expect(zeroDelta.calculationStatus).toBe("ZERO_OR_NEGATIVE_DISTANCE");
    expect(zeroDelta.anomalyFlag).toBe(true);
    expect(zeroDelta.fuelEfficiencyKmPerLitre).toBeNull();

    const unusual = calculateFuelLogMetrics({
      quantityLitres: 100,
      pricePerUnit: 95,
      previousOdometerKm: 1000,
      currentOdometerKm: 1050,
      isFullTank: true,
      isPartialRefuel: false,
    });
    expect(unusual.fuelEfficiencyKmPerLitre).toBe(0.5);
    expect(unusual.anomalyFlag).toBe(true);
  });

  it("classifies document expiry reminders accurately across 30/15/7/1 day buckets and expired docs", () => {
    const ref = new Date("2026-06-01T10:00:00.000Z");
    expect(classifyDocumentExpiryBucket("2026-05-30", ref).bucket).toBe("EXPIRED");
    expect(classifyDocumentExpiryBucket("2026-06-02", ref).bucket).toBe("REMINDER_1D");
    expect(classifyDocumentExpiryBucket("2026-06-08", ref).bucket).toBe("REMINDER_7D");
    expect(classifyDocumentExpiryBucket("2026-06-15", ref).bucket).toBe("REMINDER_15D");
    expect(classifyDocumentExpiryBucket("2026-06-28", ref).bucket).toBe("REMINDER_30D");
    expect(classifyDocumentExpiryBucket("2026-09-01", ref).bucket).toBe("VALID");
    expect(classifyDocumentExpiryBucket(null, ref).bucket).toBe("NO_EXPIRY");
  });

  it("enforces maintenance clearance rule: uploading an invoice never auto-restores vehicle", () => {
    const uploadAfterDone = validateMaintenanceLifecycleTransition("IN_PROGRESS", "UPLOAD_INVOICE");
    expect(uploadAfterDone.restoresVehicle).toBe(false);
    expect(uploadAfterDone.nextStatus).toBe("IN_PROGRESS");

    const prematureClear = validateMaintenanceLifecycleTransition("SCHEDULED", "CLEAR_AND_RESTORE");
    expect(prematureClear.allowed).toBe(false);
    expect(prematureClear.restoresVehicle).toBe(false);

    const validClear = validateMaintenanceLifecycleTransition("WORK_COMPLETED", "CLEAR_AND_RESTORE");
    expect(validClear.allowed).toBe(true);
    expect(validClear.restoresVehicle).toBe(true);
    expect(validClear.nextStatus).toBe("CLEARED");
  });

  it("validates contiguous stop ordering and monotonic pickup/drop timetable", () => {
    const valid = validateRouteStopTimetable([
      { stopId: "11111111-1111-4111-8111-111111111111", stopOrder: 1, pickupTime: "07:00", dropTime: "14:00" },
      { stopId: "22222222-2222-4222-8222-222222222222", stopOrder: 2, pickupTime: "07:15", dropTime: "14:20" },
    ]);
    expect(valid.valid).toBe(true);

    const badTime = validateRouteStopTimetable([
      { stopId: "11111111-1111-4111-8111-111111111111", stopOrder: 1, pickupTime: "07:30", dropTime: "14:00" },
      { stopId: "22222222-2222-4222-8222-222222222222", stopOrder: 2, pickupTime: "07:15", dropTime: "14:20" },
    ]);
    expect(badTime.valid).toBe(false);

    const gap = validateRouteStopTimetable([
      { stopId: "11111111-1111-4111-8111-111111111111", stopOrder: 1 },
      { stopId: "22222222-2222-4222-8222-222222222222", stopOrder: 3 },
    ]);
    expect(gap.valid).toBe(false);
  });

  it("blocks pre-trip clearance whenever a mandatory safety check fails", () => {
    const blocked = evaluatePreTripChecklistReadiness([
      ...defaultPreTripChecklistTemplate.slice(0, 6).map((i) => ({ ...i, status: "PASS" as const })),
      { ...defaultPreTripChecklistTemplate[6]!, mandatory: true, status: "FAIL" as const },
    ]);
    expect(blocked.mandatoryPassed).toBe(false);
    expect(blocked.canClear).toBe(false);
    expect(blocked.failedMandatoryCodes).toContain("PASSENGER_MANIFEST");

    const optionalFailOnly = evaluatePreTripChecklistReadiness(
      defaultPreTripChecklistTemplate.map((i) => ({
        code: i.code,
        mandatory: i.mandatory,
        status: i.mandatory ? ("PASS" as const) : ("FAIL" as const),
      })),
    );
    expect(optionalFailOnly.mandatoryPassed).toBe(true);
    expect(optionalFailOnly.canClear).toBe(true);
  });

  it("enforces individual passenger reconciliation on Pickup and Afternoon Drop workflows", () => {
    const expected = [
      { studentId: "s1", studentName: "Aarav" },
      { studentId: "s2", studentName: "Diya" },
    ];
    // Morning pickup: s1 arrived at school, s2 boarded but never disembarked at school
    const pickupIncomplete = reconcileFullTripPassengers(
      "PICKUP",
      expected,
      [
        { studentId: "s1", eventType: "ARRIVED_AT_SCHOOL", occurredAt: "2026-06-01T08:00:00Z" },
        { studentId: "s2", eventType: "BOARDED", occurredAt: "2026-06-01T07:15:00Z" },
      ],
      true,
    );
    expect(pickupIncomplete.canCloseTrip).toBe(false);
    expect(pickupIncomplete.unresolvedCount).toBe(1);
    expect(pickupIncomplete.items[1]!.status).toBe("ONBOARD_UNSETTLED");

    // Afternoon drop: guardian unavailable blocks closure unless returned to school
    const dropGuardianUnavailable = reconcileFullTripPassengers(
      "DROP",
      expected,
      [
        { studentId: "s1", eventType: "HANDED_OVER", occurredAt: "2026-06-01T14:30:00Z" },
        { studentId: "s2", eventType: "GUARDIAN_UNAVAILABLE", occurredAt: "2026-06-01T14:40:00Z" },
      ],
      true,
    );
    expect(dropGuardianUnavailable.canCloseTrip).toBe(false);
    expect(dropGuardianUnavailable.items[1]!.status).toBe("GUARDIAN_UNAVAILABLE_PENDING");

    const dropSafelyResolved = reconcileFullTripPassengers(
      "DROP",
      expected,
      [
        { studentId: "s1", eventType: "HANDED_OVER", occurredAt: "2026-06-01T14:30:00Z" },
        { studentId: "s2", eventType: "RETURNED_TO_SCHOOL", occurredAt: "2026-06-01T15:05:00Z" },
      ],
      true,
    );
    expect(dropSafelyResolved.canCloseTrip).toBe(true);
    expect(dropSafelyResolved.reconciledCount).toBe(2);
  });

  it("distinguishes LIVE, RECENTLY_UPDATED, DELAYED_UPDATE, GPS_OFFLINE, TRIP_COMPLETED, and UNAVAILABLE", () => {
    const now = new Date("2026-06-01T10:00:00.000Z");
    expect(classifyTelemetryFreshness("2026-06-01T09:59:10Z", "2026-06-01T10:05:00Z", "IN_PROGRESS", now).state).toBe("LIVE");
    expect(classifyTelemetryFreshness("2026-06-01T09:57:00Z", "2026-06-01T10:05:00Z", "IN_PROGRESS", now).state).toBe("RECENTLY_UPDATED");
    expect(classifyTelemetryFreshness("2026-06-01T09:45:00Z", "2026-06-01T10:15:00Z", "IN_PROGRESS", now).state).toBe("DELAYED_UPDATE");
    expect(classifyTelemetryFreshness("2026-06-01T09:10:00Z", "2026-06-01T09:15:00Z", "IN_PROGRESS", now).state).toBe("GPS_OFFLINE");
    expect(classifyTelemetryFreshness("2026-06-01T09:59:00Z", "2026-06-01T10:05:00Z", "COMPLETED", now).state).toBe("TRIP_COMPLETED");
    expect(classifyTelemetryFreshness(null, null, "IN_PROGRESS", now).state).toBe("LOCATION_UNAVAILABLE");
  });

  it("maps vehicle & trip status colors to required Green, Blue, Orange, Red, Grey semantics", () => {
    expect(getVehicleStatusUiColor("ON_TRIP").color).toBe("GREEN");
    expect(getVehicleStatusUiColor("ASSIGNED").color).toBe("BLUE");
    expect(getVehicleStatusUiColor("DELAYED").color).toBe("ORANGE");
    expect(getVehicleStatusUiColor("BREAKDOWN").color).toBe("RED");
    expect(getVehicleStatusUiColor("OUT_OF_SERVICE").color).toBe("GREY");
  });

  it("validates trip status graph, notification deduplication & lock-screen PII redaction", () => {
    expect(canTransitionExtendedTripStatus("DRAFT", "SCHEDULED")).toBe(true);
    expect(canTransitionExtendedTripStatus("COMPLETED", "IN_PROGRESS")).toBe(false);
    const now = new Date("2026-06-01T10:10:00.000Z");
    expect(shouldDeduplicateNotification("2026-06-01T10:02:00.000Z", 15, now)).toBe(true);
    expect(shouldDeduplicateNotification("2026-06-01T09:40:00.000Z", 15, now)).toBe(false);

    const sanitized = sanitizeLockScreenNotification({
      category: "BUS_DELAY",
      title: "Transport Delay",
      body: "Student ADM1024 at 28.61391, 77.20901 bus delayed by 10m",
    });
    expect(sanitized.body).not.toContain("28.61391");
    expect(sanitized.body).not.toContain("ADM1024");
  });

  it("parses extended vehicle, fuel, maintenance, emergency, incident, complaint & request Zod schemas", () => {
    expect(
      createTransportVehicleExtendedSchema.parse({
        vehicleNo: "BUS-99",
        registrationNo: "DL1PC9900",
        name: "North Campus Bus",
        vehicleType: "CONTRACT_VEHICLE",
        passengerCapacity: 42,
        ownershipType: "CONTRACTED",
        status: "ON_TRIP",
      }).status,
    ).toBe("ON_TRIP");

    const vid = "11111111-1111-4111-8111-111111111111";
    expect(
      createFuelLogSchema.parse({
        vehicleId: vid,
        fuelDate: "2026-06-01T08:00:00.000Z",
        fuelStation: "IndianOil",
        quantityLitres: 40,
        pricePerUnit: 92,
        idempotencyKey: "fuel-key-0001",
      }).fuelStation,
    ).toBe("IndianOil");

    expect(
      createMaintenanceRecordSchema.parse({
        vehicleId: vid,
        category: "TYRE",
        reportedIssue: "Rear left tyre tread worn",
        maintenanceDate: "2026-06-01",
        idempotencyKey: "maint-key-0001",
      }).category,
    ).toBe("TYRE");

    expect(
      createEmergencyAlertSchema.parse({
        category: "BREAKDOWN",
        title: "Alternator failure",
        description: "Stopped near Sector 18 traffic signal",
        idempotencyKey: "emg-key-0001",
      }).severity,
    ).toBe("CRITICAL");

    expect(
      createIncidentReportSchema.parse({
        category: "NEAR_MISS",
        occurredAt: "2026-06-01T08:00:00.000Z",
        locationText: "NH24 Crossing",
        description: "Sudden lane cut safely avoided",
        idempotencyKey: "inc-key-0001",
      }).category,
    ).toBe("NEAR_MISS");

    expect(
      createTransportComplaintSchema.parse({
        category: "STUDENT_SAFETY",
        priority: "URGENT",
        title: "Seatbelt latch repair",
        description: "Seat row 4 belt requires urgent clasp fix",
        idempotencyKey: "cmp-key-0001",
      }).priority,
    ).toBe("URGENT");

    expect(
      createTransportRequestSchema.parse({
        category: "DROP_STOP_CHANGE",
        studentId: vid,
        reason: "Family relocated to Sector 21",
        idempotencyKey: "req-key-0001",
      }).category,
    ).toBe("DROP_STOP_CHANGE");
  });
});
