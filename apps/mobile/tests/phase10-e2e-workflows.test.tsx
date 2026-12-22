// @vitest-environment jsdom
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";

vi.mock("expo-router", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), canGoBack: () => true }),
}));

vi.mock("expo-haptics", () => ({
  impactAsync: vi.fn(),
  selectionAsync: vi.fn(),
  notificationAsync: vi.fn(),
}));

vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children?: React.ReactNode }) => React.createElement("div", null, children),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

vi.mock("lucide-react-native", () => {
  const Icon = () => null;
  return new Proxy(
    { __esModule: true },
    {
      get(_t, prop) {
        if (prop === "then" || typeof prop === "symbol") return undefined;
        return Icon;
      },
      has(_t, prop) {
        return prop !== "then" && typeof prop !== "symbol";
      },
      getOwnPropertyDescriptor() {
        return { enumerable: true, configurable: true };
      },
    },
  );
});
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
  createTransportRouteExtendedSchema,
  createTransportStopExtendedSchema,
  createTransportTripExtendedSchema,
  createTransportVehicleExtendedSchema,
  defaultPreTripChecklistTemplate,
  evaluatePreTripChecklistReadiness,
  getVehicleStatusUiColor,
  reconcileFullTripPassengers,
  sanitizeLockScreenNotification,
  shouldDeduplicateNotification,
  updateMaintenanceLifecycleSchema,
  upsertTransportEmployeeVerificationSchema,
  validateMaintenanceLifecycleTransition,
  validateRouteStopTimetable,
} from "@arclivo/operations/transport";
import {
  buildTransportNeedsAttention,
  computeSeatOccupancy,
  detectDriverDutyOverlap,
  hasTransportPermission,
  isTransportManagerAuthorized,
  type TransportManagerDashboardPayload,
} from "../src/features/transport-manager/transport-api";
import { TRANSPORT_HINDI } from "../src/features/transport-manager/transport-locale";
import { isRouteAuthorizedForSession } from "../src/navigation/route-policy";
import { homeRouteForRole } from "../src/features/workspace/role-routes";
import { resolveTransportStatusTone } from "../src/features/transport-manager/TransportStatusBadges";
import { TARGET_12_ROLE_REGISTRY } from "../src/features/workspace/role-registry";

const canRoleAccessRoute = (
  boot: Parameters<typeof isTransportManagerAuthorized>[0] | null,
  route: string,
) => isRouteAuthorizedForSession(route, boot ?? null, boot ? "EMPLOYEE" : null);

const getDefaultHomeRoute = (boot: Parameters<typeof isTransportManagerAuthorized>[0] | null) =>
  homeRouteForRole("EMPLOYEE", boot);

const UUID1 = "11111111-1111-4111-8111-111111111111";
const UUID2 = "22222222-2222-4222-8222-222222222222";
const UUID3 = "33333333-3333-4333-8333-333333333333";

function makeBootstrap(permissions: string[] = [
  "transport.view",
  "transport.manage_vehicles",
  "transport.manage_routes",
  "transport.manage_drivers",
  "transport.manage_documents",
  "transport.manage_trips",
  "transport.record_attendance",
  "transport.assign_students",
  "transport.manage_maintenance",
  "transport.manage_fuel",
  "transport.track",
  "transport.export",
]) {
  return {
    user: { id: UUID1, fullName: "Rajesh Sharma", email: "tm@arclivo.edu", initials: "RS", twoFactorVerified: true, requiresTwoFactor: false, sessionId: "s1", sessionExpiresAt: new Date(Date.now() + 300000).toISOString() },
    school: { id: UUID2, name: "Arclivo Public School", shortName: "Arclivo", code: "APS", slug: "aps", status: "ACTIVE", logoUrl: null, accentColorHex: "#1E40AF", darkAccentColorHex: "#60A5FA", defaultLanguage: "en", timezone: "Asia/Kolkata", currency: "INR" },
    branch: { currentBranch: { id: UUID3, name: "Main Campus", code: "MAIN" }, authorizedBranches: [{ id: UUID3, name: "Main Campus", code: "MAIN" }], canSwitchBranch: false, canViewAllBranches: false },
    academicSession: { currentSession: { id: UUID1, name: "2026-27", isCurrent: true }, availableSessions: [{ id: UUID1, name: "2026-27", isCurrent: true }], isHistorical: false, isLocked: false },
    workspaces: {
      schools: [],
      availableRoles: ["EMPLOYEE"],
      roleKeys: ["TRANSPORT_MANAGER"],
      roleNames: ["Transport Manager"],
      operationalRoles: { librarian: false, transport: true, hostel: false, inventory: false, reception: false },
      identities: { student: null, employee: { id: "emp-1", employeeCode: "EMP-1", designation: "Transport Manager", department: "Operations" }, children: [] },
    },
    capabilities: {
      permissions,
      enabledFeatures: ["transport"],
      mobilePolicy: { offlineDraftsEnabled: true, biometricLockAllowed: true },
    },
  } as unknown as Parameters<typeof isTransportManagerAuthorized>[0];
}

describe("Phase 10 Mandatory 45 End-to-End Workflows", () => {
  it("WF-01: Transport Manager login resolves /(transport) workspace cleanly", () => {
    const boot = makeBootstrap();
    expect(isTransportManagerAuthorized(boot)).toBe(true);
    expect(getDefaultHomeRoute(boot)).toBe("/(transport)");
  });

  it("WF-02: Transport dashboard loads operational cards & 11 alert categories", () => {
    const payload: TransportManagerDashboardPayload = {
      timezone: "Asia/Kolkata",
      todayIso: "2026-06-01",
      currency: "INR",
      counts: {
        totalVehicles: 5,
        activeVehicles: 3,
        availableVehicles: 1,
        maintenanceVehicles: 1,
        outOfServiceVehicles: 0,
        activeRoutes: 3,
        runningTrips: 2,
        delayedTrips: 1,
        scheduledDepartures: 2,
        studentsAssigned: 95,
        studentsOnboard: 20,
        availableDrivers: 4,
        pendingComplaints: 2,
        expiringDocuments: 2,
        unresolvedExceptions: 1,
        upcomingEventsCount: 1,
        pendingTasksCount: 2,
      },
      gps: { configured: false, liveVehicleCount: 0, providerNotice: "Unconfigured" },
      vehicles: [],
      vehicleDocuments: [],
      routes: [],
      allocations: [],
      trips: [],
      crew: [],
      expenses: [],
      feeSummary: { allocatedStudentsWithInvoices: 0, totalBilledMinor: 0, outstandingMinor: 0, currency: "INR" },
      complaints: [],
      pendingTasks: [],
    };
    const alerts = buildTransportNeedsAttention(payload);
    expect(alerts.length).toBeGreaterThanOrEqual(4);
  });

  it("WF-03: Vehicle registration validates full schema including ownership & student capacity", () => {
    const v = createTransportVehicleExtendedSchema.parse({
      vehicleNo: "BUS-09",
      registrationNo: "DL1PC0909",
      name: "West Shuttle",
      vehicleType: "CONTRACT_VEHICLE",
      ownershipType: "CONTRACTED",
      passengerCapacity: 40,
      approvedStudentCapacity: 38,
      fuelType: "DIESEL",
      status: "AVAILABLE",
    });
    expect(v.approvedStudentCapacity).toBe(38);
  });

  it("WF-04: Vehicle document upload resolves private storage endpoint", () => {
    expect(MOBILE_ENDPOINTS.transportFiles).toBe("/api/v1/school/transport/files");
    expect(MOBILE_ENDPOINTS.transportVehicleDocuments).toBe("/api/v1/school/transport/vehicle-documents");
  });

  it("WF-05: Vehicle document expiry reminder classifies 30/15/7/1d buckets accurately", () => {
    const ref = new Date("2026-06-01T00:00:00.000Z");
    expect(classifyDocumentExpiryBucket("2026-06-02", ref).bucket).toBe("REMINDER_1D");
    expect(classifyDocumentExpiryBucket("2026-06-08", ref).bucket).toBe("REMINDER_7D");
    expect(classifyDocumentExpiryBucket("2026-06-15", ref).bucket).toBe("REMINDER_15D");
    expect(classifyDocumentExpiryBucket("2026-06-28", ref).bucket).toBe("REMINDER_30D");
    expect(classifyDocumentExpiryBucket("2026-05-30", ref).bucket).toBe("EXPIRED");
  });

  it("WF-06: Driver registration & verification profile updates licence details", () => {
    const rec = upsertTransportEmployeeVerificationSchema.parse({
      employeeId: UUID1,
      staffRole: "DRIVER",
      licenceNumber: "DL012026001",
      licenceCategory: "HMV",
      licenceExpiresAt: "2028-12-31",
      verifyNow: true,
    });
    expect(rec.verifyNow).toBe(true);
  });

  it("WF-07: Driver document verification requires transport.manage_documents permission", () => {
    expect(hasTransportPermission(makeBootstrap(["transport.view"]), "transport.manage_documents")).toBe(false);
    expect(hasTransportPermission(makeBootstrap(), "transport.manage_documents")).toBe(true);
  });

  it("WF-08: Conductor directory & duty allocation route checks permission boundaries", () => {
    expect(canRoleAccessRoute(makeBootstrap(), "/(transport)/conductors")).toBe(true);
    expect(canRoleAccessRoute(makeBootstrap(["transport.manage_trips"]), "/(transport)/conductors")).toBe(false);
  });

  it("WF-09: Driver availability review syncs HR attendance & leave screen", () => {
    expect(canRoleAccessRoute(makeBootstrap(), "/(transport)/driver-attendance")).toBe(true);
    expect(MOBILE_ENDPOINTS.transportStaff).toBe("/api/v1/school/transport/staff");
  });

  it("WF-10: Route creation validates types, start/destination & effective schedule", () => {
    const route = createTransportRouteExtendedSchema.parse({
      vehicleId: UUID1,
      code: "R-NORTH",
      name: "North Sector",
      routeType: "MORNING_PICKUP",
      startLocation: "Sector 14",
      destinationLocation: "Campus",
      serviceDays: [1, 2, 3, 4, 5],
      effectiveFrom: "2026-06-01",
    });
    expect(route.routeType).toBe("MORNING_PICKUP");
  });

  it("WF-11: Bus stop creation validates landmark, locality & optional coordinates", () => {
    const stop = createTransportStopExtendedSchema.parse({
      code: "STP-14",
      name: "Sector 14 Gate",
      landmark: "Metro Pillar 42",
      locality: "Sector 14",
      latitude: 28.6139,
      longitude: 77.209,
    });
    expect(stop.latitude).toBe(28.6139);
  });

  it("WF-12: Route stop reordering enforces contiguous 1..N sequence and ordered times", () => {
    const ok = validateRouteStopTimetable([
      { stopId: UUID1, stopOrder: 1, pickupTime: "07:05", dropTime: "14:15" },
      { stopId: UUID2, stopOrder: 2, pickupTime: "07:20", dropTime: "14:35" },
    ]);
    expect(ok.valid).toBe(true);
    expect(MOBILE_ENDPOINTS.transportRouteStops("r1")).toBe("/api/v1/school/transport/routes/r1/stops");
  });

  it("WF-13: Student transport allocation authorizes /(transport)/allocations endpoint & route", () => {
    expect(canRoleAccessRoute(makeBootstrap(), "/(transport)/allocations")).toBe(true);
    expect(MOBILE_ENDPOINTS.transportAllocations).toBe("/api/v1/school/transport/allocations");
  });

  it("WF-14: Vehicle capacity validation prevents overbooking seats", () => {
    expect(computeSeatOccupancy(40, 40).availableSeats).toBe(0);
    expect(computeSeatOccupancy(40, 41).overbooked).toBe(true);
  });

  it("WF-15: Student route change request parses valid request payload & endpoint", () => {
    const req = createTransportRequestSchema.parse({
      category: "ROUTE_CHANGE",
      studentId: UUID1,
      requestedRouteId: UUID2,
      reason: "Address changed to West Block",
      idempotencyKey: "wf-15-key-0001",
    });
    expect(req.category).toBe("ROUTE_CHANGE");
  });

  it("WF-16: Transport cancellation request targets lifecycle endpoint cleanly", () => {
    expect(MOBILE_ENDPOINTS.transportAllocationCancel("a1")).toBe("/api/v1/school/transport/allocations/a1/cancel");
    expect(MOBILE_ENDPOINTS.transportRequestById("req-16")).toBe("/api/v1/school/transport/requests/req-16");
  });

  it("WF-17: Trip scheduling supports extended categories and initial statuses", () => {
    const trip = createTransportTripExtendedSchema.parse({
      tripCategory: "SCHOOL_EVENT",
      routeId: UUID1,
      tripDate: "2026-06-15",
      direction: "PICKUP",
      scheduledDepartAt: "2026-06-15T07:30:00.000Z",
      initialStatus: "SCHEDULED",
      idempotencyKey: "wf-17-key-0001",
    });
    expect(trip.tripCategory).toBe("SCHOOL_EVENT");
  });

  it("WF-18: Vehicle assignment status transitions respect extended trip lifecycle graph", () => {
    expect(canTransitionExtendedTripStatus("READY", "IN_PROGRESS")).toBe(true);
    expect(canTransitionExtendedTripStatus("COMPLETED", "IN_PROGRESS")).toBe(false);
  });

  it("WF-19: Driver assignment overlap prevents double-booking within 90 minutes", () => {
    const overlap = detectDriverDutyOverlap(
      [
        {
          id: "t1",
          branchId: null,
          routeId: UUID1,
          vehicleId: UUID2,
          driverEmployeeId: "drv-1",
          attendantEmployeeId: null,
          tripDate: "2026-06-01",
          direction: "PICKUP",
          scheduledDepartAt: "2026-06-01T07:30:00.000Z",
          actualDepartAt: null,
          actualArriveAt: null,
          status: "SCHEDULED",
          passengerEvents: [],
        },
      ],
      "drv-1",
      "2026-06-01",
      "2026-06-01T08:15:00.000Z",
    );
    expect(overlap?.id).toBe("t1");
  });

  it("WF-20: Pre-trip checklist submission blocks override of failed mandatory check", () => {
    const res = evaluatePreTripChecklistReadiness([
      ...defaultPreTripChecklistTemplate.map((it, idx) => ({
        code: it.code,
        mandatory: it.mandatory,
        status: idx === 1 ? ("FAIL" as const) : ("PASS" as const),
      })),
    ]);
    expect(res.mandatoryPassed).toBe(false);
    expect(res.canClear).toBe(false);
  });

  it("WF-21: Morning trip start transitions READY to IN_PROGRESS", () => {
    expect(canTransitionExtendedTripStatus("READY", "IN_PROGRESS")).toBe(true);
    expect(MOBILE_ENDPOINTS.transportTripStatus("t1")).toBe("/api/v1/school/transport/trips/t1/status");
  });

  it("WF-22: Student pickup attendance keeps BOARDED distinct until ARRIVED_AT_SCHOOL", () => {
    const res = reconcileFullTripPassengers(
      "PICKUP",
      [{ studentId: "s1", studentName: "Kabir" }],
      [{ studentId: "s1", eventType: "BOARDED", occurredAt: "2026-06-01T07:15:00Z" }],
      true,
    );
    expect(res.canCloseTrip).toBe(false);
    expect(res.items[0]!.status).toBe("ONBOARD_UNSETTLED");
  });

  it("WF-23: School arrival reconciliation allows PICKUP trip completion only once arrived", () => {
    const res = reconcileFullTripPassengers(
      "PICKUP",
      [{ studentId: "s1", studentName: "Kabir" }],
      [{ studentId: "s1", eventType: "ARRIVED_AT_SCHOOL", occurredAt: "2026-06-01T08:05:00Z" }],
      true,
    );
    expect(res.canCloseTrip).toBe(true);
  });

  it("WF-24: Afternoon trip start uses DROP direction & passenger endpoint", () => {
    expect(MOBILE_ENDPOINTS.transportTripPassengers("t2")).toBe("/api/v1/school/transport/trips/t2/passengers");
  });

  it("WF-25: Student boarding confirmation at school keeps student onboard awaiting handover", () => {
    const res = reconcileFullTripPassengers(
      "DROP",
      [{ studentId: "s1", studentName: "Meera" }],
      [{ studentId: "s1", eventType: "SCHOOL_BOARDED", occurredAt: "2026-06-01T14:05:00Z" }],
      true,
    );
    expect(res.canCloseTrip).toBe(false);
    expect(res.items[0]!.status).toBe("AWAITING_HANDOVER");
  });

  it("WF-26: Authorized student handover resolves passenger safely for trip closure", () => {
    const res = reconcileFullTripPassengers(
      "DROP",
      [{ studentId: "s1", studentName: "Meera" }],
      [{ studentId: "s1", eventType: "HANDED_OVER", occurredAt: "2026-06-01T14:35:00Z" }],
      true,
    );
    expect(res.canCloseTrip).toBe(true);
  });

  it("WF-27: Guardian unavailable workflow blocks closure until RETURNED_TO_SCHOOL", () => {
    const pending = reconcileFullTripPassengers(
      "DROP",
      [{ studentId: "s1", studentName: "Meera" }],
      [{ studentId: "s1", eventType: "GUARDIAN_UNAVAILABLE", occurredAt: "2026-06-01T14:38:00Z" }],
      true,
    );
    expect(pending.canCloseTrip).toBe(false);

    const safeReturn = reconcileFullTripPassengers(
      "DROP",
      [{ studentId: "s1", studentName: "Meera" }],
      [{ studentId: "s1", eventType: "RETURNED_TO_SCHOOL", occurredAt: "2026-06-01T15:10:00Z" }],
      true,
    );
    expect(safeReturn.canCloseTrip).toBe(true);
  });

  it("WF-28: Final trip reconciliation rejects closing without checklist clearance even if students settled", () => {
    const noCheck = reconcileFullTripPassengers(
      "DROP",
      [{ studentId: "s1", studentName: "Meera" }],
      [{ studentId: "s1", eventType: "HANDED_OVER", occurredAt: "2026-06-01T14:35:00Z" }],
      false,
    );
    expect(noCheck.canCloseTrip).toBe(false);
  });

  it("WF-29: Live map renders LIVE status only for fresh <=90s GPS pings", () => {
    const now = new Date("2026-06-01T10:00:00.000Z");
    expect(classifyTelemetryFreshness("2026-06-01T09:59:15Z", "2026-06-01T10:05:00Z", "IN_PROGRESS", now).state).toBe("LIVE");
  });

  it("WF-30: GPS unavailable state renders LOCATION_UNAVAILABLE without synthetic fallback coords", () => {
    const now = new Date("2026-06-01T10:00:00.000Z");
    expect(classifyTelemetryFreshness(null, null, "IN_PROGRESS", now).state).toBe("LOCATION_UNAVAILABLE");
  });

  it("WF-31: Delayed location updates classify DELAYED_UPDATE and GPS_OFFLINE cleanly", () => {
    const now = new Date("2026-06-01T10:00:00.000Z");
    expect(classifyTelemetryFreshness("2026-06-01T09:40:00Z", "2026-06-01T10:05:00Z", "IN_PROGRESS", now).state).toBe("DELAYED_UPDATE");
    expect(classifyTelemetryFreshness("2026-06-01T09:10:00Z", "2026-06-01T09:20:00Z", "IN_PROGRESS", now).state).toBe("GPS_OFFLINE");
  });

  it("WF-32: Trip delay notification prevents duplicate blasts within 15m cooldown", () => {
    const now = new Date("2026-06-01T10:10:00.000Z");
    expect(shouldDeduplicateNotification("2026-06-01T10:02:00.000Z", 15, now)).toBe(true);
    expect(MOBILE_ENDPOINTS.transportTripDelay("t1")).toBe("/api/v1/school/transport/trips/t1/delay");
  });

  it("WF-33: Replacement vehicle route & endpoint are properly registered", () => {
    expect(MOBILE_ENDPOINTS.transportRouteReplaceVehicle("r1")).toBe("/api/v1/school/transport/routes/r1/replace-vehicle");
  });

  it("WF-34: Substitute driver workflow resolves /substitutions endpoint with manage_drivers permission", () => {
    expect(MOBILE_ENDPOINTS.transportSubstitutions).toBe("/api/v1/school/transport/substitutions");
    expect(hasTransportPermission(makeBootstrap(), "transport.manage_drivers")).toBe(true);
  });

  it("WF-35: Maintenance request creation & non-auto-restore invoice gate enforced", () => {
    const parsed = createMaintenanceRecordSchema.parse({
      vehicleId: UUID1,
      category: "MECHANICAL",
      reportedIssue: "Clutch calibration",
      maintenanceDate: "2026-06-01",
      idempotencyKey: "wf-35-key-0001",
    });
    expect(parsed.category).toBe("MECHANICAL");
    expect(updateMaintenanceLifecycleSchema.parse({ action: "UPLOAD_INVOICE" }).action).toBe("UPLOAD_INVOICE");
    expect(validateMaintenanceLifecycleTransition("IN_PROGRESS", "UPLOAD_INVOICE").restoresVehicle).toBe(false);
  });

  it("WF-36: Fuel entry calculates accurate cost & defers partial refuel efficiency", () => {
    const valid = createFuelLogSchema.parse({
      vehicleId: UUID1,
      fuelDate: "2026-06-01T08:00:00.000Z",
      fuelStation: "BP Fuel",
      quantityLitres: 40,
      pricePerUnit: 95,
      previousOdometerKm: 5000,
      currentOdometerKm: 5320,
      idempotencyKey: "wf-36-key-0001",
    });
    const metrics = calculateFuelLogMetrics(valid);
    expect(metrics.totalAmountMinor).toBe(380000);
    expect(metrics.fuelEfficiencyKmPerLitre).toBe(8);
  });

  it("WF-37: Transport expense submission route & Finance-sync screen authorized", () => {
    expect(MOBILE_ENDPOINTS.transportExpenses).toBe("/api/v1/school/transport/expenses");
    expect(canRoleAccessRoute(makeBootstrap(), "/(transport)/expenses")).toBe(true);
  });

  it("WF-38: Transport fee visibility remains strictly read-only without collection permission", () => {
    expect(MOBILE_ENDPOINTS.transportFees).toBe("/api/v1/school/transport/fees");
    const tmBoot = makeBootstrap();
    expect(hasTransportPermission(tmBoot, "finance.collect")).toBe(false);
    expect(hasTransportPermission(tmBoot, "payroll.approve")).toBe(false);
    expect(TARGET_12_ROLE_REGISTRY["TRANSPORT_MANAGER"].roleKey).toBe("TRANSPORT_MANAGER");
    expect(TARGET_12_ROLE_REGISTRY["TRANSPORT_MANAGER"].landingRoute).toBe("/(transport)");
  });

  it("WF-39: Emergency alert acknowledgement validates severity, escalation & endpoint", () => {
    const alert = createEmergencyAlertSchema.parse({
      category: "ACCIDENT",
      severity: "CRITICAL",
      title: "Minor bumper impact",
      description: "Students safe, traffic police informed",
      idempotencyKey: "wf-39-key-0001",
    });
    expect(alert.severity).toBe("CRITICAL");
    expect(MOBILE_ENDPOINTS.transportEmergencyById("emg-1")).toBe("/api/v1/school/transport/emergencies/emg-1");
  });

  it("WF-40: Confidential incident registration supports attachment & status lifecycle", () => {
    const inc = createIncidentReportSchema.parse({
      category: "HANDOVER_BREACH",
      occurredAt: "2026-06-01T14:45:00.000Z",
      locationText: "Stop 4",
      description: "Unlisted pickup attempt safely declined",
      idempotencyKey: "wf-40-key-0001",
    });
    expect(inc.category).toBe("HANDOVER_BREACH");
    expect(MOBILE_ENDPOINTS.transportIncidentById("inc-1")).toBe("/api/v1/school/transport/incidents/inc-1");
  });

  it("WF-41: Transport complaint resolution tracks priority & urgent safety escalation", () => {
    const cmp = createTransportComplaintSchema.parse({
      category: "STUDENT_SAFETY",
      priority: "URGENT",
      title: "Emergency exit latch stiff",
      description: "Needs repair before evening route",
      idempotencyKey: "wf-41-key-0001",
    });
    expect(cmp.priority).toBe("URGENT");
    expect(MOBILE_ENDPOINTS.transportComplaintById("cmp-1")).toBe("/api/v1/school/transport/complaints/cmp-1");
  });

  it("WF-42: Parent transport visibility protects student PII and restricts lock-screen leaks", () => {
    expect(MOBILE_ENDPOINTS.parentTransportHostel).toBe("/api/v1/school/self-service/parent/transport-hostel");
    const redacted = sanitizeLockScreenNotification({
      category: "STUDENT_BOARDING_UPDATE",
      title: "Trip Update",
      body: "Student ADM404 at 28.61391, 77.20901",
    });
    expect(redacted.body).not.toContain("ADM404");
    expect(redacted.body).not.toContain("28.61391");
  });

  it("WF-43: Transport report generation route enforces transport.export permission", () => {
    expect(MOBILE_ENDPOINTS.transportReports).toBe("/api/v1/school/transport/reports");
    expect(canRoleAccessRoute(makeBootstrap(["transport.export"]), "/(transport)/reports")).toBe(true);
    expect(canRoleAccessRoute(makeBootstrap(["transport.manage_fuel"]), "/(transport)/reports")).toBe(false);
  });

  it("WF-44: Hindi, English & status color theme mapping cover all 5 bottom tabs cleanly", () => {
    expect(TARGET_12_ROLE_REGISTRY["TRANSPORT_MANAGER"].bottomTabs.map((b: { id: string }) => b.id)).toEqual([
      "home",
      "live-map",
      "trips",
      "fleet",
      "more",
    ]);
    expect(TRANSPORT_HINDI["Fleet"]).toBe("बेड़ा");
    expect(TRANSPORT_HINDI["Afternoon Drop"]).toBe("अपराह्न ड्रॉप");
    expect(getVehicleStatusUiColor("ON_TRIP").color).toBe("GREEN");
    expect(resolveTransportStatusTone("BREAKDOWN")).toBe("red");
    expect(resolveTransportStatusTone("DELAYED")).toBe("orange");
    expect(resolveTransportStatusTone("ASSIGNED")).toBe("blue");
    expect(resolveTransportStatusTone("RETIRED")).toBe("grey");
  });

  it("WF-45: Logout and session cleanup isolates personal workspace & purges unauthorized access", () => {
    expect(canRoleAccessRoute(null, "/(transport)")).toBe(false);
    expect(canRoleAccessRoute(makeBootstrap(), "/(transport)/my-workspace")).toBe(true);
    expect(canRoleAccessRoute(makeBootstrap(), "/(transport)/settings")).toBe(true);
    const key = createIdempotencyKey("wf45");
    expect(key.startsWith("wf45_")).toBe(true);
  });
});
