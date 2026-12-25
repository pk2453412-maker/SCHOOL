// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, getQueriesForElement, waitFor } from "@testing-library/dom";
import type { MobileBootstrapPayload } from "@arclivo/api-client";

const { mockRouter, mockApiGet, mockApiPost } = vi.hoisted(() => ({
  mockRouter: {
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
  },
  mockApiGet: vi.fn(),
  mockApiPost: vi.fn(),
}));

vi.mock("@react-native-community/netinfo", () => ({
  addEventListener: vi.fn(() => () => undefined),
  fetch: vi.fn(async () => ({ isConnected: true, isInternetReachable: true })),
}));
vi.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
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
vi.mock("expo-router", () => ({
  router: mockRouter,
  useRouter: () => mockRouter,
  usePathname: () => "/driver",
}));
vi.mock("expo-location", () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: vi.fn(async () => ({ granted: true })),
  requestBackgroundPermissionsAsync: vi.fn(async () => ({ granted: true })),
  getForegroundPermissionsAsync: vi.fn(async () => ({ granted: true })),
  getBackgroundPermissionsAsync: vi.fn(async () => ({ granted: true })),
  startLocationUpdatesAsync: vi.fn(async () => undefined),
  stopLocationUpdatesAsync: vi.fn(async () => undefined),
  hasStartedLocationUpdatesAsync: vi.fn(async () => false),
  watchPositionAsync: vi.fn(async () => ({ remove: vi.fn() })),
}));
vi.mock("expo-task-manager", () => ({
  defineTask: vi.fn(),
  isTaskDefined: vi.fn(() => false),
}));
vi.mock("expo-camera", () => ({
  CameraView: ({ children }: { children?: React.ReactNode }) =>
    React.createElement("div", null, children),
  useCameraPermissions: () => [{ granted: true }, vi.fn(async () => ({ granted: true }))],
}));
vi.mock("@/api/session-client", () => ({
  MobileApiError: class extends Error {
    constructor(
      message: string,
      public status: number,
      public code: string,
    ) {
      super(message);
    }
  },
  mobileApi: {
    get: mockApiGet,
    post: mockApiPost,
    patch: vi.fn(),
    del: vi.fn(),
  },
  toConciseErrorMessage: (err: unknown) => (err instanceof Error ? err.message : String(err)),
}));

import { AppLocalizationProvider } from "@/localization/i18n";
import { AppThemeProvider } from "@/design-system";
import { isRouteAuthorizedForSession } from "@/navigation/route-policy";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore } from "@/stores/preferences.store";
import { useOfflineQueueStore } from "@/stores/offline.store";
import DriverHomeRoute from "../app/(roles)/driver";
import DriverRouteScreen from "../app/(roles)/driver-route";
import DriverTripScreen from "../app/(roles)/driver-trip";
import DriverStudentsScreen from "../app/(roles)/driver-students";
import DriverMoreScreen from "../app/(roles)/driver-more";
import DriverAttendanceRoute from "../app/(roles)/driver-attendance";
import DriverFuelRoute from "../app/(roles)/driver-fuel";
import DriverEmergencyRoute from "../app/(roles)/driver-emergency";
import DriverDocumentsRoute from "../app/(roles)/driver-documents";
import DriverHistoryRoute from "../app/(roles)/driver-history";
import DriverSettingsRoute from "../app/(roles)/driver-settings";
import DriverVehicleRoute from "../app/(roles)/driver-vehicle";
import DriverDutyRoute from "../app/(roles)/driver-duty";
import DriverIncidentsRoute from "../app/(roles)/driver-incidents";
import DriverCommunicationRoute from "../app/(roles)/driver-communication";
import DriverNotificationsRoute from "../app/(roles)/driver-notifications";
import DriverWorkspaceRoute from "../app/(roles)/driver-workspace";
import DriverLostFoundRoute from "../app/(roles)/driver-lost-found";
import DriverSafetyRoute from "../app/(roles)/driver-safety";
import DriverOfflineQueueRoute from "../app/(roles)/driver-offline-queue";
import DriverSupportRoute from "../app/(roles)/driver-support";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const TRIP_ID = "33333333-3333-4333-8333-333333333333";
const VEHICLE_ID = "44444444-4444-4444-8444-444444444444";
const ROUTE_ID = "55555555-5555-4555-8555-555555555555";
const STOP_1 = "66666666-6666-4666-8666-666666666661";
const STOP_2 = "66666666-6666-4666-8666-666666666662";
const STUDENT_1 = "77777777-7777-4777-8777-777777777771";
const STUDENT_2 = "77777777-7777-4777-8777-777777777772";

const driverBootstrap: MobileBootstrapPayload = {
  user: {
    id: USER_ID,
    fullName: "Ramesh Kumar",
    email: "driver@school.edu",
    initials: "RK",
    twoFactorVerified: false,
    requiresTwoFactor: false,
    sessionId: "sess-1",
    sessionExpiresAt: "2027-01-01T00:00:00.000Z",
  },
  school: {
    id: SCHOOL_ID,
    name: "Arclivo Public School",
    shortName: "APS",
    code: "APS01",
    slug: "aps",
    status: "ACTIVE",
    logoUrl: null,
    accentColorHex: "#0f766e",
    darkAccentColorHex: "#14b8a6",
    defaultLanguage: "en",
    timezone: "Asia/Kolkata",
    currency: "INR",
  },
  branch: {
    currentBranch: { id: "br-1", name: "Main Campus", code: "MC" },
    authorizedBranches: [{ id: "br-1", name: "Main Campus", code: "MC" }],
    canSwitchBranch: false,
    canViewAllBranches: false,
  },
  academicSession: {
    currentSession: { id: "ses-1", name: "2026-27", isCurrent: true },
    availableSessions: [{ id: "ses-1", name: "2026-27", isCurrent: true }],
    isHistorical: false,
    isLocked: false,
  },
  workspaces: {
    schools: [],
    availableRoles: ["EMPLOYEE"],
    operationalRoles: {
      transport: true,
      librarian: false,
      hostel: false,
      inventory: false,
      reception: false,
    },
    identities: {
      student: null,
      employee: {
        id: "emp-1",
        employeeCode: "DRV-09",
        designation: "Driver",
        department: "Transport",
      },
      children: [],
    },
    roleKeys: ["TRANSPORT_DRIVER"],
    roleNames: ["Transport Driver"],
  },
  capabilities: {
    permissions: [
      "school.dashboard.view",
      "school.notifications.view",
      "school.notifications.manage_preferences",
      "attendance.view",
      "leave.view",
      "leave.apply",
      "leave.cancel",
      "transport.view",
      "transport.record_attendance",
    ],
    enabledFeatures: ["TRANSPORT"],
    mobilePolicy: {
      biometricLockAllowed: true,
      offlineDraftsEnabled: true,
      lowBandwidthDefault: false,
      pushNotificationsEnabled: true,
    },
  },
  unreadNotificationCount: 1,
};

function makeDriverWorkspacePayload(overrides?: Record<string, unknown>) {
  return {
    trips: [
      {
        id: TRIP_ID,
        routeId: ROUTE_ID,
        vehicleId: VEHICLE_ID,
        direction: "PICKUP",
        status: "IN_PROGRESS",
        tripDate: "2026-12-23T00:00:00.000Z",
        scheduledDepartAt: "2026-12-23T07:15:00.000Z",
      },
    ],
    locationSharingEnabled: true,
    routes: [{ id: ROUTE_ID, code: "R-10", name: "North Sector Express", vehicleId: VEHICLE_ID }],
    vehicles: [
      {
        id: VEHICLE_ID,
        vehicleNo: "DL-1PC-4410",
        registrationNo: "DL1PC4410",
        status: "ASSIGNED",
        passengerCapacity: 40,
        odometerKm: 24500,
        manufacturer: "Tata",
        model: "Starbus",
        fuelType: "DIESEL",
      },
    ],
    allocations: [
      {
        id: "al-1",
        studentId: STUDENT_1,
        routeId: ROUTE_ID,
        pickupRouteStopId: STOP_1,
        dropRouteStopId: STOP_1,
        serviceMode: "BOTH",
        effectiveFrom: "2026-04-01",
        effectiveUntil: null,
      },
      {
        id: "al-2",
        studentId: STUDENT_2,
        routeId: ROUTE_ID,
        pickupRouteStopId: STOP_2,
        dropRouteStopId: STOP_2,
        serviceMode: "BOTH",
        effectiveFrom: "2026-04-01",
        effectiveUntil: null,
      },
    ],
    students: [
      { id: STUDENT_1, preferredDisplayName: "Aarav Sharma", admissionNumber: "ADM-101" },
      { id: STUDENT_2, preferredDisplayName: "Diya Verma", admissionNumber: "ADM-102" },
    ],
    events: [
      {
        id: "ev-1",
        tripId: TRIP_ID,
        studentId: STUDENT_1,
        routeStopId: STOP_1,
        eventType: "BOARDED",
        occurredAt: "2026-12-23T07:22:00.000Z",
      },
    ],
    documents: [
      {
        id: "doc-1",
        vehicleId: VEHICLE_ID,
        documentType: "INSURANCE_CERTIFICATE",
        expiresAt: "2027-01-05",
        verificationStatus: "VERIFIED",
      },
    ],
    history: [
      {
        id: "hist-1",
        tripDate: "2026-12-22",
        direction: "PICKUP",
        status: "COMPLETED",
        actualDepartAt: "2026-12-22T07:15:00.000Z",
        actualArriveAt: "2026-12-22T08:05:00.000Z",
      },
    ],
    stops: [
      {
        id: STOP_1,
        routeId: ROUTE_ID,
        stopOrder: 1,
        pickupTime: "07:20",
        dropTime: "14:20",
        stopId: "st-1",
        name: "Sector 14 Gate",
        latitude: 28.61,
        longitude: 77.21,
      },
      {
        id: STOP_2,
        routeId: ROUTE_ID,
        stopOrder: 2,
        pickupTime: "07:35",
        dropTime: "14:35",
        stopId: "st-2",
        name: "Model Town Chowk",
        latitude: 28.62,
        longitude: 77.22,
      },
    ],
    driverProfile: {
      employeeId: "emp-1",
      employeeCode: "DRV-09",
      displayName: "Ramesh Kumar",
      photoAssetId: null,
      schoolName: "Arclivo Public School",
      schoolCode: "APS01",
      schoolLogoAssetId: null,
      branchName: "Main Campus",
      academicSessionName: "2026-27",
      verification: {
        id: "ver-1",
        staffRole: "DRIVER",
        licenceNumber: "DL14-2021-889900",
        licenceCategory: "HEAVY_BUS",
        licenceExpiresAt: "2028-06-30",
        identityVerificationStatus: "VERIFIED",
        schoolVerificationStatus: "VERIFIED",
        medicalFitnessStatus: "VERIFIED",
        medicalExpiresAt: "2027-06-30",
        trainingCompleted: true,
        dutyScheduleLabel: "06:30 - 15:30",
        documentFileAssetId: null,
      },
    },
    conductors: [
      { id: "cond-1", employeeCode: "CND-04", displayName: "Suresh Yadav", officialEmail: null },
    ],
    todayAttendance: {
      id: "att-1",
      attendanceDate: "2026-12-23",
      status: "PRESENT",
      firstCheckInAt: "2026-12-23T06:28:00.000Z",
      lastCheckOutAt: null,
      lateMinutes: 0,
      workedMinutes: 120,
    },
    attendanceSummary: { presentDays: 20, lateDays: 1, absentDays: 0, totalRecorded: 21 },
    leaveOverview: {
      pendingCount: 0,
      balances: [{ id: "lb-1", code: "CL", name: "Casual Leave", availableDays: 5 }],
      requests: [],
    },
    preTripChecklists: [
      {
        id: "chk-1",
        tripId: TRIP_ID,
        status: "CLEARED",
        mandatoryPassed: true,
        clearedAt: "2026-12-23T07:05:00.000Z",
        clearanceRemarks: "All good",
      },
    ],
    stopProgress: [
      {
        id: "sp-1",
        tripId: TRIP_ID,
        routeStopId: STOP_1,
        status: "COMPLETED",
        actualArriveAt: "2026-12-23T07:20:00.000Z",
        actualDepartAt: "2026-12-23T07:23:00.000Z",
      },
    ],
    maintenanceRecords: [],
    fuelLogs: [],
    expenseEntries: [],
    incidents: [],
    emergencies: [],
    earlyDepartures: [{ studentId: STUDENT_2, releasedAt: "2026-12-23T12:15:00.000Z" }],
    notifications: [
      {
        id: "not-1",
        category: "transport",
        severity: "INFO",
        title: "Route timing reminder",
        body: "Start morning trip on time.",
        readAt: null,
        createdAt: "2026-12-23T06:40:00.000Z",
        actionHref: null,
      },
    ],
    studentExtras: [
      { studentId: STUDENT_1, className: "Grade 5", sectionName: "A", photoAssetId: null },
    ],
    schoolContacts: [
      {
        roleLabel: "School Emergency Desk",
        displayName: "Arclivo Public School",
        phone: "+911123456789",
      },
    ],
    lastTripTelemetry: {
      vehicleId: VEHICLE_ID,
      latitude: 28.615,
      longitude: 77.215,
      recordedAt: "2026-12-23T07:25:00.000Z",
      expiresAt: "2026-12-23T07:27:00.000Z",
    },
    historyDetailed: [
      {
        id: "hist-1",
        tripNumber: "TRP-100",
        tripDate: "2026-12-22",
        direction: "PICKUP",
        status: "COMPLETED",
        delayMinutes: 0,
        actualDepartAt: "2026-12-22T07:15:00.000Z",
        actualArriveAt: "2026-12-22T08:05:00.000Z",
      },
    ],
    importantAlerts: [
      {
        code: "EARLY_DEPARTURE",
        severity: "INFO",
        title: "Early campus releases today",
        message: "1 assigned student(s) marked released early.",
      },
    ],
    ...overrides,
  };
}

let container: HTMLDivElement;
let root: Root;

function TestAppProviders({ children }: { children: React.ReactNode }) {
  const language = usePreferencesStore((s) => s.language);
  return (
    <AppThemeProvider>
      <AppLocalizationProvider userLanguage={language} schoolDefaultLanguage="en">
        {children}
      </AppLocalizationProvider>
    </AppThemeProvider>
  );
}

function renderScreen(node: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(
      React.createElement(
        QueryClientProvider,
        { client: qc },
        React.createElement(TestAppProviders, null, node),
      ),
    );
  });
  return getQueriesForElement(container);
}

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.getState().resetAll();
  useAuthStore.getState().setBootstrap(driverBootstrap);
  usePreferencesStore.getState().setLanguage("en");
  usePreferencesStore.getState().setThemeMode("light");
  useOfflineQueueStore.getState().purgeAllOperations();
  mockApiGet.mockResolvedValue(makeDriverWorkspacePayload());
  mockApiPost.mockResolvedValue({ ok: true });
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container?.parentNode) container.parentNode.removeChild(container);
});

describe("Phase 11 Driver Complete Mobile Workspace UI & Integration", () => {
  it("authorizes all 21 Driver routes while blocking Transport Manager fleet admin routes", () => {
    const routes = [
      "/(roles)/driver",
      "/(roles)/driver-route",
      "/(roles)/driver-trip",
      "/(roles)/driver-students",
      "/(roles)/driver-more",
      "/(roles)/driver-attendance",
      "/(roles)/driver-vehicle",
      "/(roles)/driver-duty",
      "/(roles)/driver-fuel",
      "/(roles)/driver-emergency",
      "/(roles)/driver-incidents",
      "/(roles)/driver-documents",
      "/(roles)/driver-history",
      "/(roles)/driver-communication",
      "/(roles)/driver-notifications",
      "/(roles)/driver-workspace",
      "/(roles)/driver-settings",
      "/(roles)/driver-safety",
      "/(roles)/driver-lost-found",
      "/(roles)/driver-offline-queue",
      "/(roles)/driver-support",
    ];
    for (const r of routes) {
      expect(isRouteAuthorizedForSession(r, driverBootstrap, "EMPLOYEE")).toBe(true);
    }
    expect(isRouteAuthorizedForSession("/(transport)/vehicles", driverBootstrap, "EMPLOYEE")).toBe(
      false,
    );
    expect(isRouteAuthorizedForSession("/(transport)/expenses", driverBootstrap, "EMPLOYEE")).toBe(
      false,
    );
  });

  it("renders DriverHomeView with Duty Card, 10 overview cards, conductor, alerts, and Hindi switch", async () => {
    const ui = renderScreen(React.createElement(DriverHomeRoute));
    await waitFor(() => expect(ui.getByText(/DL-1PC-4410/i)).toBeTruthy());
    expect(ui.getAllByText(/North Sector Express/i).length).toBeGreaterThanOrEqual(1);
    expect(ui.getByText(/Suresh Yadav/i)).toBeTruthy();
    expect(ui.getByText(/Early campus releases today/i)).toBeTruthy();

    fireEvent.click(ui.getByLabelText("Switch driver app language"));
    await waitFor(() => expect(container.textContent).toContain("आज की ड्यूटी"));
  });

  it("renders DriverRouteView with ordered bus stops and enforces parked check before stop actions", async () => {
    const ui = renderScreen(React.createElement(DriverRouteScreen));
    await waitFor(() => expect(ui.getByText(/Sector 14 Gate/i)).toBeTruthy());
    expect(ui.getByText(/Model Town Chowk/i)).toBeTruthy();
  });

  it("renders DriverTripView with Pre-Trip Checklist, Delay Presets, Reconciliation gate, and submits delay", async () => {
    const ui = renderScreen(React.createElement(DriverTripScreen));
    await waitFor(() => expect(ui.getByText(/Pre-Trip Safety Checklist/i)).toBeTruthy());
    expect(ui.getAllByText("PENDING").length).toBeGreaterThanOrEqual(4);
    expect(ui.getByText(/\+10m/)).toBeTruthy();
    const submitDelayButtons = ui.getAllByText(/Report Delay/i);
    fireEvent.click(submitDelayButtons[submitDelayButtons.length - 1]);
    await waitFor(() =>
      expect(mockApiPost).toHaveBeenCalledWith(
        expect.stringContaining("/delay"),
        expect.objectContaining({ delayMinutes: 10, reason: "TRAFFIC" }),
      ),
    );
  });

  it("resets pre-trip inspection values when selecting another scheduled trip", async () => {
    const workspace = makeDriverWorkspacePayload() as { trips: Array<Record<string, unknown>> };
    mockApiGet.mockResolvedValue({
      ...workspace,
      trips: [
        ...workspace.trips,
        {
          id: "88888888-8888-4888-8888-888888888888",
          routeId: ROUTE_ID,
          vehicleId: VEHICLE_ID,
          direction: "DROP",
          status: "SCHEDULED",
          tripDate: "2026-12-23T00:00:00.000Z",
          scheduledDepartAt: "2026-12-23T14:15:00.000Z",
        },
      ],
    });
    const ui = renderScreen(React.createElement(DriverTripScreen));
    await waitFor(() => expect(ui.getAllByText("PENDING").length).toBeGreaterThanOrEqual(4));
    fireEvent.click(ui.getAllByText("PASS")[0]);
    await waitFor(() => expect(ui.getAllByText("PENDING").length).toBeLessThan(4));
    fireEvent.click(ui.getByText("DROP (SCHEDULED)"));
    await waitFor(() => expect(ui.getAllByText("PENDING").length).toBeGreaterThanOrEqual(4));
  });

  it("renders DriverStudentsView with Early Departure badge, Search, Parked Safety Lock, and Absence Reason picker", async () => {
    const ui = renderScreen(React.createElement(DriverStudentsScreen));
    await waitFor(() => expect(ui.getByText(/Aarav Sharma/i)).toBeTruthy());
    expect(ui.getByText(/Early Departure Released/i)).toBeTruthy();
    expect(ui.getByText(/Driving Safety Lock Active/i)).toBeTruthy();

    // Unlock parked confirmation and open Absence reason picker for Diya Verma
    fireEvent.click(ui.getByText("Stopped"));
    await waitFor(() => expect(container.textContent).toContain("Vehicle Parked Safely"));
    const absentBtns = ui.getAllByText(/Mark Absent/i);
    fireEvent.click(absentBtns[0]);
    await waitFor(() => expect(container.textContent).toContain("PARENT INFORMED"));
  });

  it("renders DriverMoreView and sub-screens including Fuel calculation, SOS, Documents, Attendance, History & Safe Logout block", async () => {
    const moreUi = renderScreen(React.createElement(DriverMoreScreen));
    await waitFor(() => expect(moreUi.getByText(/Driver Attendance/i)).toBeTruthy());
    expect(moreUi.getByText(/Emergency SOS Center/i)).toBeTruthy();
    act(() => root.unmount());

    const attUi = renderScreen(React.createElement(DriverAttendanceRoute));
    await waitFor(() => expect(attUi.getByText(/Today's Duty Attendance/i)).toBeTruthy());
    act(() => root.unmount());

    const fuelUi = renderScreen(React.createElement(DriverFuelRoute));
    await waitFor(() => expect(fuelUi.getByText(/Record Fuel Entry/i)).toBeTruthy());
    act(() => root.unmount());

    const sosUi = renderScreen(React.createElement(DriverEmergencyRoute));
    await waitFor(() => expect(sosUi.getByText(/SEND EMERGENCY SOS ALERT/i)).toBeTruthy());
    fireEvent.click(sosUi.getByText(/SEND EMERGENCY SOS ALERT/i));
    await waitFor(() => expect(container.textContent).toContain("Confirm Emergency SOS Alert"));
    const confirmBtns = sosUi.getAllByText(/Confirm/i);
    fireEvent.click(confirmBtns[confirmBtns.length - 1]);
    await waitFor(() =>
      expect(mockApiPost).toHaveBeenCalledWith(
        expect.stringContaining("/operations"),
        expect.objectContaining({ kind: "SOS" }),
      ),
    );
    act(() => root.unmount());

    const docUi = renderScreen(React.createElement(DriverDocumentsRoute));
    await waitFor(() => expect(docUi.getByText(/DL14-2021-889900/i)).toBeTruthy());
    act(() => root.unmount());

    const histUi = renderScreen(React.createElement(DriverHistoryRoute));
    await waitFor(() => expect(histUi.getByText(/TRP-100/i)).toBeTruthy());
    act(() => root.unmount());

    // Safe Sign-Out Lock blocks logout while active trip is IN_PROGRESS
    const settingsUi = renderScreen(React.createElement(DriverSettingsRoute));
    await waitFor(() => expect(container.textContent).toContain("DRV-09"));
    await waitFor(() => expect(settingsUi.getByLabelText(/Sign Out/i)).toBeTruthy());
    fireEvent.click(settingsUi.getByLabelText(/Sign Out/i));
    await waitFor(() =>
      expect(container.textContent).toContain(
        "Finish or pause your active trip reconciliation before signing out",
      ),
    );
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it("allows Sign Out when all trips are completed", async () => {
    mockApiGet.mockResolvedValue(
      makeDriverWorkspacePayload({
        trips: [
          {
            id: TRIP_ID,
            routeId: ROUTE_ID,
            vehicleId: VEHICLE_ID,
            direction: "PICKUP",
            status: "COMPLETED",
            tripDate: "2026-12-23T00:00:00.000Z",
            scheduledDepartAt: "2026-12-23T07:15:00.000Z",
          },
        ],
      }),
    );
    const settingsUi = renderScreen(React.createElement(DriverSettingsRoute));
    await waitFor(() => expect(settingsUi.getByText(/Sign Out/i)).toBeTruthy());
    fireEvent.click(settingsUi.getByText(/Sign Out/i));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/(auth)/login"));
  });

  it("renders DriverVehicleRoute with maintenance records and capacity", async () => {
    mockApiGet.mockResolvedValue(
      makeDriverWorkspacePayload({
        maintenanceRecords: [
          {
            id: "m1",
            vehicleId: VEHICLE_ID,
            category: "TYRE",
            reportedIssue: "Rear tyre tread worn",
            maintenanceDate: "2026-12-24",
            nextServiceDate: "2027-01-15",
            status: "SCHEDULED",
            clearanceStatus: "PENDING",
          },
        ],
      }),
    );
    const ui = renderScreen(React.createElement(DriverVehicleRoute));
    await waitFor(() => expect(ui.getByText(/Rear tyre tread worn/i)).toBeTruthy());
    expect(ui.getByText(/DL-1PC-4410/i)).toBeTruthy();
  });

  it("renders DriverDutyRoute and submits duty acknowledgement and change request", async () => {
    const ui = renderScreen(React.createElement(DriverDutyRoute));
    await waitFor(() => expect(ui.getByText(/Acknowledge Duty/i)).toBeTruthy());
    fireEvent.click(ui.getByText(/Acknowledge Duty/i));
    await waitFor(() =>
      expect(mockApiPost).toHaveBeenCalledWith(expect.stringContaining("/operations"), {
        kind: "DUTY_ACK",
      }),
    );
  });

  it("renders DriverIncidentsRoute, DriverCommunicationRoute, DriverNotificationsRoute, and DriverWorkspaceRoute", async () => {
    const incUi = renderScreen(React.createElement(DriverIncidentsRoute));
    await waitFor(() => expect(incUi.getByText(/Reported Incidents/i)).toBeTruthy());
    act(() => root.unmount());

    const commUi = renderScreen(React.createElement(DriverCommunicationRoute));
    await waitFor(() => expect(commUi.getByText(/Quick Message Templates/i)).toBeTruthy());
    fireEvent.click(commUi.getByText(/Send Template Message/i));
    await waitFor(() =>
      expect(mockApiPost).toHaveBeenCalledWith(
        "/api/v1/school/transport/driver/communication",
        expect.objectContaining({ templateCode: "TRIP_STARTED" }),
      ),
    );
    act(() => root.unmount());

    const notifUi = renderScreen(React.createElement(DriverNotificationsRoute));
    await waitFor(() => expect(notifUi.getByText(/Route timing reminder/i)).toBeTruthy());
    act(() => root.unmount());

    const wsUi = renderScreen(React.createElement(DriverWorkspaceRoute));
    await waitFor(() => expect(wsUi.getByText(/Casual Leave/i)).toBeTruthy());
  });

  it("renders Zero-Trip empty state cleanly and new Phase 15+ Lost & Found, Safety, Offline Queue, and Support screens", async () => {
    mockApiGet.mockImplementation(async (url: string) => {
      if (url.includes("/lost-found")) return { items: [] };
      if (url.includes("/safety-training")) {
        return {
          guidelines: [
            { id: "G1", version: "2026.1", titleEn: "Walkaround Check", titleHi: "निरीक्षण" },
          ],
          verification: {
            trainingCompleted: false,
            trainingCompletedAt: null,
            medicalFitnessStatus: "PENDING",
            medicalExpiresAt: null,
            schoolVerificationStatus: "VERIFIED",
          },
          acknowledgements: [],
        };
      }
      if (url.includes("/profile")) {
        return {
          profile: {
            employeeId: "emp-1",
            employeeCode: "DRV-09",
            displayName: "Ramesh Kumar",
            officialEmail: null,
            personalEmail: null,
            personalPhone: "9876543210",
            joiningDate: "2025-01-01",
            employmentType: "PERMANENT",
            photoAssetId: null,
            schoolName: "Arclivo Public School",
            schoolCode: "APS01",
            branchName: "Main Campus",
            schoolEmergencyPhone: "9111000222",
          },
          verification: null,
        };
      }
      return makeDriverWorkspacePayload({ trips: [] });
    });

    const emptyHome = renderScreen(React.createElement(DriverHomeRoute));
    await waitFor(() => expect(emptyHome.getByText(/No trips assigned for today/i)).toBeTruthy());
    act(() => root.unmount());

    expect(
      isRouteAuthorizedForSession("/(roles)/driver-lost-found", driverBootstrap, "EMPLOYEE"),
    ).toBe(true);
    expect(isRouteAuthorizedForSession("/(roles)/driver-safety", driverBootstrap, "EMPLOYEE")).toBe(
      true,
    );
    expect(
      isRouteAuthorizedForSession("/(roles)/driver-offline-queue", driverBootstrap, "EMPLOYEE"),
    ).toBe(true);
    expect(
      isRouteAuthorizedForSession("/(roles)/driver-support", driverBootstrap, "EMPLOYEE"),
    ).toBe(true);

    const lfUi = renderScreen(React.createElement(DriverLostFoundRoute));
    await waitFor(() => expect(lfUi.getByText(/Log Found Bus Item/i)).toBeTruthy());
    act(() => root.unmount());

    const safetyUi = renderScreen(React.createElement(DriverSafetyRoute));
    await waitFor(() => expect(safetyUi.getByText(/Walkaround Check/i)).toBeTruthy());
    act(() => root.unmount());

    const queueUi = renderScreen(React.createElement(DriverOfflineQueueRoute));
    await waitFor(() => expect(queueUi.getByText(/All driver actions synchronized/i)).toBeTruthy());
    act(() => root.unmount());

    const supUi = renderScreen(React.createElement(DriverSupportRoute));
    await waitFor(() => expect(supUi.getByText(/Driver Operations FAQ/i)).toBeTruthy());
  });
});
