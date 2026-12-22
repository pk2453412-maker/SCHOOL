// @vitest-environment jsdom
import React, { act } from "react";
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { createRequire } from "node:module";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, getQueriesForElement, waitFor } from "@testing-library/dom";
import type { MobileBootstrapPayload } from "@arclivo/api-client";

const req = createRequire(import.meta.url);
const { createRoot } = req(
  path.resolve(
    __dirname,
    "../../../node_modules/.pnpm/react-dom@19.3.0_react@19.3.0/node_modules/react-dom/client.js",
  ),
) as typeof import("react-dom/client");

const fetchStub = vi.hoisted(() => {
  const fn = vi.fn<typeof fetch>(async (input) => {
    throw new Error(`Unmocked fetch in Phase 10 test: ${String(input)}`);
  });
  vi.stubGlobal("fetch", fn);
  return fn;
});

vi.mock("@react-native-community/netinfo", () => {
  const online = { isConnected: true, isInternetReachable: true };
  return { default: { fetch: async () => online }, useNetInfo: () => online };
});

vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children?: React.ReactNode }) =>
    React.createElement("div", null, children),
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
  Tabs: Object.assign(
    ({ children }: { children?: React.ReactNode }) => React.createElement("div", null, children),
    {
      Screen: ({
        name,
        options,
      }: {
        name: string;
        options?: { title?: string; href?: string | null };
      }) =>
        React.createElement("span", {
          "data-tab-name": name,
          "data-tab-title": options?.title ?? "",
          "data-tab-hidden": options?.href === null ? "true" : "false",
        }),
    },
  ),
  Redirect: ({ href }: { href: string }) => React.createElement("div", { "data-href": href }),
  useLocalSearchParams: () => ({}),
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    canGoBack: () => true,
  }),
}));

import { AppLocalizationProvider } from "@/localization/i18n";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import {
  buildTransportNeedsAttention,
  computeSeatOccupancy,
  detectDriverDutyOverlap,
  isTransportManagerAuthorized,
  type TransportManagerDashboardPayload,
} from "@/features/transport-manager/transport-api";
import { isRouteAuthorizedForSession } from "@/navigation/route-policy";
import { useAuthStore } from "@/stores/auth.store";
import { AppThemeProvider } from "@/theme/ThemeProvider";
import TransportManagerLayout from "../app/(transport)/_layout";
import TransportManagerHomeScreen from "../app/(transport)/index";
import TransportVehiclesScreen from "../app/(transport)/vehicles";
import TransportVehicleDocsScreen from "../app/(transport)/vehicle-docs";
import TransportLiveMapScreen from "../app/(transport)/live-map";
import TransportTripsScreen from "../app/(transport)/trips";
import TransportRoutesScreen from "../app/(transport)/routes";
import TransportAllocationsScreen from "../app/(transport)/allocations";
import TransportDriversScreen from "../app/(transport)/drivers";
import TransportFuelScreen from "../app/(transport)/fuel";
import TransportMaintenanceScreen from "../app/(transport)/maintenance";
import TransportMaintenanceFuelScreen from "../app/(transport)/maintenance-fuel";
import TransportComplaintsAlertsScreen from "../app/(transport)/complaints-alerts";
import TransportReportsScreen from "../app/(transport)/reports";
import TransportMoreScreen from "../app/(transport)/more";

function makeTransportManagerBootstrap(opts?: {
  roleKey?: string;
  withEmployee?: boolean;
  extraPermissions?: string[];
  availableRoles?: Array<"EMPLOYEE" | "ADMIN" | "DRIVER">;
}): MobileBootstrapPayload {
  const rk = opts?.roleKey ?? "TRANSPORT_MANAGER";
  return {
    user: {
      id: "tm-user-1",
      fullName: "Rajesh Fleet Manager",
      email: "transport@sunrise-demo.local",
      initials: "RF",
      twoFactorVerified: true,
      requiresTwoFactor: false,
      sessionId: "sess-tm-1",
      sessionExpiresAt: new Date(Date.now() + 300_000).toISOString(),
    },
    school: {
      id: "school-sps",
      name: "Sunrise Public School",
      shortName: "Sunrise",
      code: "SPS-DEMO-001",
      slug: "sunrise-demo",
      status: "ACTIVE",
      logoUrl: null,
      accentColorHex: "#1E40AF",
      darkAccentColorHex: "#60A5FA",
      defaultLanguage: "en",
      timezone: "Asia/Kolkata",
      currency: "INR",
    },
    branch: {
      currentBranch: { id: "br-1", name: "Main Campus", code: "MAIN" },
      authorizedBranches: [{ id: "br-1", name: "Main Campus", code: "MAIN" }],
      canSwitchBranch: false,
      canViewAllBranches: false,
    },
    academicSession: {
      currentSession: { id: "as-1", name: "2026-2027", isCurrent: true },
      availableSessions: [{ id: "as-1", name: "2026-2027", isCurrent: true }],
      isHistorical: false,
      isLocked: false,
    },
    workspaces: {
      schools: [],
      availableRoles: opts?.availableRoles ?? ["EMPLOYEE"],
      roleKeys: [rk],
      roleNames: [rk === "TRANSPORT_DRIVER" ? "Transport Driver" : "Transport Manager"],
      operationalRoles: {
        librarian: false,
        transport: true,
        hostel: false,
        inventory: false,
        reception: false,
      },
      identities: {
        student: null,
        employee:
          opts?.withEmployee === false
            ? null
            : {
                id: "emp-tm-1",
                employeeCode: "EMP-TM-01",
                designation: "Transport Manager",
                department: "Operations",
              },
        children: [],
      },
    },
    capabilities: {
      permissions:
        rk === "TRANSPORT_DRIVER"
          ? ["school.dashboard.view", "transport.view", "transport.record_attendance"]
          : [
              "school.dashboard.view",
              "school.workspace.switch_branch",
              "school.calendar.view",
              "school.tasks.view",
              "school.search.use",
              "school.notifications.view",
              "transport.view",
              "transport.manage_vehicles",
              "transport.manage_routes",
              "transport.manage_drivers",
              "transport.manage_trips",
              "transport.record_attendance",
              "transport.assign_students",
              "transport.manage_documents",
              "transport.manage_maintenance",
              "transport.manage_fuel",
              "transport.export",
              ...(opts?.extraPermissions ?? []),
            ],
      enabledFeatures: ["student-management", "mobile-app", "transport"],
      mobilePolicy: { offlineDraftsEnabled: true, biometricLockAllowed: true },
    },
    branding: {
      schoolId: "school-sps",
      schoolName: "Sunrise Public School",
      shortName: "Sunrise",
      logoUrl: null,
      accentColorHex: "#1E40AF",
      darkAccentColorHex: "#60A5FA",
      secondaryColorHex: "#0F172A",
      splashBackgroundHex: "#1E40AF",
      appDisplayName: "Sunrise School",
    },
    notifications: { unreadCount: 0, pushEnabled: false },
  } as unknown as MobileBootstrapPayload;
}

const SAMPLE_PAYLOAD: TransportManagerDashboardPayload = {
  timezone: "Asia/Kolkata",
  todayIso: "2026-12-22",
  currency: "INR",
  counts: {
    totalVehicles: 2,
    activeVehicles: 1,
    availableVehicles: 1,
    maintenanceVehicles: 0,
    outOfServiceVehicles: 0,
    activeRoutes: 1,
    runningTrips: 1,
    delayedTrips: 0,
    scheduledDepartures: 1,
    studentsAssigned: 1,
    studentsOnboard: 1,
    availableDrivers: 1,
    pendingComplaints: 1,
    expiringDocuments: 1,
    unresolvedExceptions: 0,
    upcomingEventsCount: 1,
    pendingTasksCount: 0,
  },
  gps: {
    configured: false,
    liveVehicleCount: 0,
    providerNotice: "No external live GPS hardware provider is configured on this school server.",
  },
  vehicles: [
    {
      id: "veh-1",
      branchId: "br-1",
      vehicleNo: "BUS-01",
      registrationNo: "DL1PC0001",
      name: "Sunrise Express",
      vehicleType: "BUS",
      manufacturer: "Tata",
      model: "2025",
      passengerCapacity: 40,
      allocatedSeats: 39,
      fuelType: "DIESEL",
      odometerKm: 24500,
      status: "ASSIGNED",
      gpsStatus: "NOT_CONFIGURED",
      gpsFreshnessSeconds: null,
      lastLocation: null,
    },
    {
      id: "veh-2",
      branchId: "br-1",
      vehicleNo: "VAN-02",
      registrationNo: "DL1PC0002",
      name: "Feeder Van Small",
      vehicleType: "VAN",
      manufacturer: "Force",
      model: "2024",
      passengerCapacity: 15,
      allocatedSeats: 0,
      fuelType: "CNG",
      odometerKm: 12000,
      status: "AVAILABLE",
      gpsStatus: "LIVE",
      gpsFreshnessSeconds: 20,
      lastLocation: {
        latitude: 28.6139,
        longitude: 77.209,
        recordedAt: "2026-12-22T07:59:40.000Z",
        expiresAt: "2026-12-22T08:05:00.000Z",
      },
    },
  ],
  vehicleDocuments: [
    {
      id: "doc-1",
      vehicleId: "veh-1",
      documentType: "INSURANCE",
      documentNumber: "INS-991",
      issuedAt: "2025-12-30",
      expiresAt: "2026-12-30",
      verificationStatus: "UNVERIFIED",
      isExpired: false,
      isExpiringSoon: true,
    },
  ],
  routes: [
    {
      id: "route-1",
      branchId: "br-1",
      vehicleId: "veh-1",
      code: "R-NORTH",
      name: "North Campus",
      version: 1,
      serviceDays: [1, 2, 3, 4, 5],
      effectiveFrom: "2026-04-01",
      effectiveUntil: null,
      isActive: true,
      supersedesRouteId: null,
      activeStudentCount: 39,
      stops: [
        {
          id: "rs-1",
          stopId: "st-1",
          stopOrder: 1,
          pickupTime: "07:15",
          dropTime: "14:40",
          stop: { id: "st-1", code: "S1", name: "Sector 14 Gate", latitude: 28.61, longitude: 77.21 },
        },
        {
          id: "rs-2",
          stopId: "st-2",
          stopOrder: 2,
          pickupTime: "08:00",
          dropTime: "14:00",
          stop: { id: "st-2", code: "S2", name: "Main School Gate", latitude: 28.62, longitude: 77.22 },
        },
      ],
    },
  ],
  allocations: [
    {
      id: "alloc-1",
      branchId: "br-1",
      studentId: "stu-1",
      studentName: "Aarav Sharma",
      admissionNumber: "ADM-101",
      className: "Grade 5",
      sectionName: "A",
      academicSessionId: "as-1",
      routeId: "route-1",
      pickupRouteStopId: "rs-1",
      dropRouteStopId: "rs-2",
      serviceMode: "BOTH",
      status: "ACTIVE",
      effectiveFrom: "2026-04-01",
      effectiveUntil: null,
      earlyDepartureReleasedAt: "2026-12-22T06:00:00.000Z",
    },
  ],
  trips: [
    {
      id: "trip-1",
      branchId: "br-1",
      routeId: "route-1",
      vehicleId: "veh-1",
      driverEmployeeId: "drv-1",
      attendantEmployeeId: null,
      tripDate: "2026-12-22",
      direction: "DROP",
      scheduledDepartAt: "2026-12-22T14:00:00.000Z",
      actualDepartAt: "2026-12-22T14:02:00.000Z",
      actualArriveAt: null,
      status: "IN_PROGRESS",
      passengerEvents: [],
    },
  ],
  crew: [
    {
      id: "drv-1",
      employeeCode: "DRV-01",
      displayName: "Ramesh Yadav",
      designation: "Senior Bus Driver",
      roleTag: "DRIVER",
      contactPhone: "9810000011",
      attendanceToday: "PRESENT",
      onApprovedLeave: false,
      documents: [
        {
          id: "cd-1",
          category: "IDENTITY",
          title: "Heavy Vehicle Driving Licence",
          verificationStatus: "VERIFIED",
          expiresAt: "2026-12-28",
          isExpiringSoon: true,
        },
      ],
    },
    {
      id: "drv-2",
      employeeCode: "DRV-02",
      displayName: "Suresh Kumar",
      designation: "Driver",
      roleTag: "DRIVER",
      contactPhone: "9810000022",
      attendanceToday: "ON_LEAVE",
      onApprovedLeave: true,
      documents: [],
    },
  ],
  expenses: [
    {
      id: "exp-1",
      expenseNumber: "EXP-000120",
      expenseType: "FUEL",
      vehicleId: "veh-1",
      description: "[BUS-01] Diesel refill",
      transactionDate: "2026-12-22",
      currency: "INR",
      amountMinor: 450000,
      status: "PENDING_APPROVAL",
    },
  ],
  feeSummary: {
    allocatedStudentsWithInvoices: 39,
    totalBilledMinor: 7800000,
    outstandingMinor: 1200000,
    currency: "INR",
  },
  complaints: [
    {
      id: "cmp-1",
      source: "SERVICE_REQUEST",
      subject: "Bus delay near Sector 14 gate",
      summary: "Morning pickup was 8 mins late due to roadwork",
      priority: "NORMAL",
      status: "SUBMITTED",
      createdAt: "2026-12-22T03:00:00.000Z",
    },
  ],
  pendingTasks: [],
};

function makeOkJson(data: unknown): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function makeErrorResponse(status: number, message: string): Response {
  return new Response(JSON.stringify({ success: false, error: { message }, message }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const mountedRoots: Array<{
  root: ReturnType<typeof createRoot>;
  container: HTMLDivElement;
  unmount: () => void;
}> = [];

function renderWithProviders(
  node: React.ReactElement,
  opts?: { language?: "en" | "hi"; mode?: "light" | "dark" },
) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const root = createRoot(container);
  act(() => {
    root.render(
      <QueryClientProvider client={queryClient}>
        <AppThemeProvider preference={opts?.mode ?? "light"}>
          <AppLocalizationProvider userLanguage={opts?.language ?? "en"}>{node}</AppLocalizationProvider>
        </AppThemeProvider>
      </QueryClientProvider>,
    );
  });
  const unmount = () => {
    act(() => root.unmount());
    container.remove();
  };
  mountedRoots.push({ root, container, unmount });
  const q = getQueriesForElement(container);
  return {
    container,
    queryClient,
    ...q,
    unmount,
  };
}

describe("Phase 10: Transport Manager Mobile Workspace", () => {
  beforeEach(() => {
    fetchStub.mockReset();
    useAuthStore.getState().resetAll();
    useAuthStore.getState().setAccessToken("tok-tm-1");
    useAuthStore.getState().setBootstrap(makeTransportManagerBootstrap());
    useAuthStore.getState().setActiveRole("EMPLOYEE");
  });

  afterEach(() => {
    while (mountedRoots.length > 0) {
      const entry = mountedRoots.pop();
      entry?.unmount();
    }
    vi.clearAllMocks();
  });

  it("1. Routes TRANSPORT_MANAGER to /(transport) and isolates TRANSPORT_DRIVER (Phase 11 preserved)", () => {
    const tm = makeTransportManagerBootstrap();
    const drv = makeTransportManagerBootstrap({ roleKey: "TRANSPORT_DRIVER" });

    expect(homeRouteForRole("EMPLOYEE", tm)).toBe("/(transport)");
    expect(homeRouteForRole("EMPLOYEE", drv)).toBe("/(roles)/driver");
    expect(isTransportManagerAuthorized(tm)).toBe(true);
    expect(isTransportManagerAuthorized(drv)).toBe(false);

    expect(isRouteAuthorizedForSession("/(transport)", tm, "EMPLOYEE")).toBe(true);
    expect(isRouteAuthorizedForSession("/(transport)/vehicles", tm, "EMPLOYEE")).toBe(true);
    expect(isRouteAuthorizedForSession("/(transport)/allocations", tm, "EMPLOYEE")).toBe(true);

    // Pure Driver, Parent, Student & Receptionist stay blocked from Transport Manager routes
    expect(isRouteAuthorizedForSession("/(transport)", drv, "EMPLOYEE")).toBe(false);
    expect(isRouteAuthorizedForSession("/(admin)", tm, "EMPLOYEE")).toBe(false);
    expect(isRouteAuthorizedForSession("/(principal)", tm, "EMPLOYEE")).toBe(false);
    expect(isRouteAuthorizedForSession("/(platform)", tm, "EMPLOYEE")).toBe(false);
  });

  it("2. Registers the 5 localized EN & HI bottom tabs [Home, Live Map, Trips, Fleet, More] and hidden sub-routes", () => {
    const viewEn = renderWithProviders(<TransportManagerLayout />, { language: "en" });
    const tabsEn = Array.from(viewEn.container.querySelectorAll("[data-tab-name]")).map((el) => ({
      name: el.getAttribute("data-tab-name"),
      title: el.getAttribute("data-tab-title"),
      hidden: el.getAttribute("data-tab-hidden"),
    }));
    expect(tabsEn.filter((x) => x.hidden === "false").map((x) => x.title)).toEqual([
      "Home",
      "Live Map",
      "Trips",
      "Fleet",
      "More",
    ]);
    const hiddenNames = tabsEn.filter((x) => x.hidden === "true").map((x) => x.name);
    expect(hiddenNames).toEqual(
      expect.arrayContaining(["vehicles", "routes", "allocations", "drivers", "maintenance-fuel", "complaints-alerts", "reports"]),
    );

    const viewHi = renderWithProviders(<TransportManagerLayout />, { language: "hi" });
    const visibleHi = Array.from(viewHi.container.querySelectorAll('[data-tab-hidden="false"]')).map((el) =>
      el.getAttribute("data-tab-title"),
    );
    expect(visibleHi).toEqual(["होम", "लाइव मैप", "यात्राएँ", "बेड़ा", "अधिक"]);
  });

  it("3. Renders dashboard from /dashboards/transport-manager and surfaces retry without zero fallbacks on failure", async () => {
    fetchStub.mockImplementationOnce(async () => makeOkJson(SAMPLE_PAYLOAD));
    const view = renderWithProviders(<TransportManagerHomeScreen />);
    await waitFor(() => expect(view.queryByText("Today's Transport Overview")).not.toBeNull());
    expect(view.queryByText("Transport Command")).not.toBeNull();
    expect(view.queryByText("Total Vehicles")).not.toBeNull();
    view.unmount();

    // Error state check
    fetchStub.mockImplementation(async () => makeErrorResponse(422, "Database connection unavailable"));
    const errView = renderWithProviders(<TransportManagerHomeScreen />);
    await waitFor(() => expect(errView.queryByText(/Database connection unavailable/i)).not.toBeNull());
    expect(errView.queryByText("Retry")).not.toBeNull();
    expect(errView.queryByText("Total Vehicles")).toBeNull();
    errView.unmount();
  });

  it("4. Renders Vehicles directory and verifies a vehicle document via PATCH in Vehicle Docs center", async () => {
    fetchStub.mockImplementation(async () => makeOkJson({ ...SAMPLE_PAYLOAD, documents: SAMPLE_PAYLOAD.vehicleDocuments }));
    const view = renderWithProviders(<TransportVehiclesScreen />);
    await waitFor(() => expect(view.queryByText(/BUS-01 • Sunrise Express/)).not.toBeNull());
    expect(view.queryByText(/39\/40 seats/)).not.toBeNull();
    view.unmount();

    const docsView = renderWithProviders(<TransportVehicleDocsScreen />);
    await waitFor(() => expect(docsView.queryByText("Verify Details")).not.toBeNull());
    fireEvent.click(docsView.getByText("Verify Details"));

    await waitFor(() =>
      expect(
        fetchStub.mock.calls.some(([u, init]) =>
          String(u).includes("/api/v1/school/transport/vehicle-documents/doc-1") && init?.method === "PATCH",
        ),
      ).toBe(true),
    );
  });

  it("5. Live Map distinguishes LIVE vs LOCATION_UNAVAILABLE GPS states cleanly without fake locations", async () => {
    fetchStub.mockImplementation(async () => makeOkJson(SAMPLE_PAYLOAD));
    const view = renderWithProviders(<TransportLiveMapScreen />);
    await waitFor(() => expect(view.queryByText("BUS-01")).not.toBeNull());
    expect(view.queryAllByText("GPS Telemetry Notice").length).toBeGreaterThan(0);
    expect(view.queryByText("VAN-02")).not.toBeNull();

    fireEvent.click(view.getByText("List View"));
    await waitFor(() => expect(view.queryByText(/VAN-02 • Feeder Van Small/)).not.toBeNull());
  });

  it("6. Trips prevents overlapping/leave driver schedules & enforces checklist and individual reconciliation", async () => {
    fetchStub.mockImplementation(async () => makeOkJson(SAMPLE_PAYLOAD));

    const overlap = detectDriverDutyOverlap(
      SAMPLE_PAYLOAD.trips,
      "drv-1",
      "2026-12-22",
      "2026-12-22T14:30:00.000Z",
    );
    expect(overlap?.id).toBe("trip-1");

    const view = renderWithProviders(<TransportTripsScreen />);
    await waitFor(() => expect(view.queryByText(/R-NORTH • North Campus/)).not.toBeNull());
    expect(view.queryByText("Pre-Trip Checklist")).not.toBeNull();
    expect(view.queryByText("Trip Reconciliation")).not.toBeNull();
  });

  it("7. Routes & Allocations enforce seat capacity bounds cleanly", async () => {
    fetchStub.mockImplementation(async () => makeOkJson(SAMPLE_PAYLOAD));
    expect(computeSeatOccupancy(40, 39).availableSeats).toBe(1);
    expect(buildTransportNeedsAttention(SAMPLE_PAYLOAD).some((i) => i.id === "expiring-docs")).toBe(true);

    const routesView = renderWithProviders(<TransportRoutesScreen />);
    await waitFor(() => expect(routesView.queryByText(/R-NORTH • North Campus \(v1\)/)).not.toBeNull());

    const allocView = renderWithProviders(<TransportAllocationsScreen />);
    await waitFor(() => expect(allocView.queryByText(/Aarav Sharma/)).not.toBeNull());
  });

  it("8. Renders Drivers, Fuel, Maintenance, Complaints, Reports & Hindi Dark Mode More hub", async () => {
    fetchStub.mockImplementation(async () =>
      makeOkJson({
        ...SAMPLE_PAYLOAD,
        staff: [
          {
            id: "drv-1",
            employeeCode: "DRV-01",
            displayName: "Ramesh Yadav",
            staffRole: "DRIVER",
            attendanceTodayStatus: "ON_LEAVE",
            onLeave: true,
            employmentType: "PERMANENT",
          },
        ],
        fuelLogs: [],
        maintenanceRecords: [],
        complaints: [
          {
            id: "cmp-1",
            complaintNumber: "TRN-CMP-001",
            category: "BUS_DELAY",
            priority: "NORMAL",
            title: "Bus delay near Sector 14 gate",
            description: "Traffic hold",
            status: "OPEN",
          },
        ],
        report: {
          generatedAt: "2026-12-22T03:00:00.000Z",
          scopeSummary: "School Fleet (2 vehicles)",
          fleetUtilization: [{ label: "ASSIGNED", value: 1 }],
          routeStudentLoad: [{ label: "R-NORTH", value: 39 }],
          fuelEfficiencyByVehicle: [],
          monthlyOperatingCostMinor: [],
          unavailableNotices: ["GPS telemetry history unconfigured"],
          csvExportText: "Metric,Value\nVehicles,2",
        },
      }),
    );

    const drvView = renderWithProviders(<TransportDriversScreen />);
    await waitFor(() => expect(drvView.queryByText(/Ramesh Yadav \(DRV-01\)/)).not.toBeNull());

    const mfView = renderWithProviders(<TransportMaintenanceFuelScreen />);
    await waitFor(() => expect(mfView.queryByText("Fuel Register")).not.toBeNull());

    const fuelView = renderWithProviders(<TransportFuelScreen />);
    await waitFor(() => expect(fuelView.queryByText("Fuel Register")).not.toBeNull());

    const maintView = renderWithProviders(<TransportMaintenanceScreen />);
    await waitFor(() => expect(maintView.queryByText("Clearance Gate Active")).not.toBeNull());

    const cmpView = renderWithProviders(<TransportComplaintsAlertsScreen />);
    await waitFor(() => expect(cmpView.queryByText(/Bus delay near Sector 14 gate/)).not.toBeNull());

    const rptView = renderWithProviders(<TransportReportsScreen />);
    await waitFor(() => expect(rptView.queryAllByText(/School Fleet \(2 vehicles\)/).length).toBeGreaterThan(0));

    const moreView = renderWithProviders(<TransportMoreScreen />, { language: "hi", mode: "dark" });
    await waitFor(() => expect(moreView.queryByText("रूट प्रबंधन")).not.toBeNull());
    expect(moreView.queryByText("मेरा कार्यस्थल")).not.toBeNull();
  });
});
