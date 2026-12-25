// @vitest-environment jsdom
import React, { act } from "react";
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppLocalizationProvider } from "@/localization/i18n";
import { AppThemeProvider } from "@/theme/ThemeProvider";
import { useAuthStore } from "@/stores/auth.store";
import {
  TransportInteractiveMap,
  resolveTransportVehicleMarkerColor,
  type LiveVehicleMapItem,
} from "@/features/transport-manager/TransportInteractiveMap";
import {
  TransportStatusBadge,
  resolveTransportStatusTone,
} from "@/features/transport-manager/TransportStatusBadges";
import { TransportReportsCharts } from "@/features/transport-manager/TransportReportsCharts";
import { TransportOfflineBanner } from "@/features/transport-manager/TransportOfflineBanner";
import { TransportChecklistSheet } from "@/features/transport-manager/TransportChecklistSheet";
import { TransportReconciliationSheet } from "@/features/transport-manager/TransportReconciliationSheet";
import { TRANSPORT_HINDI } from "@/features/transport-manager/transport-locale";
import TransportManagerHomeScreen from "../app/(transport)/index";
import TransportFleetHubScreen from "../app/(transport)/fleet";
import TransportMoreScreen from "../app/(transport)/more";

vi.mock("expo-router", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), canGoBack: () => true }),
}));

vi.mock("@react-native-community/netinfo", () => {
  const online = { isConnected: true, isInternetReachable: true };
  return { default: { fetch: async () => online }, useNetInfo: () => online };
});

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

const REQUIRED_12_WIDTHS = [320, 360, 375, 390, 393, 412, 414, 428, 480, 600, 768, 1024] as const;

const SAMPLE_VEHICLES: LiveVehicleMapItem[] = [
  {
    vehicleId: "veh-1",
    vehicleNo: "BUS-01",
    name: "Sunrise Express",
    status: "ON_TRIP",
    routeId: "route-1",
    routeName: "R1 • North Sector",
    tripId: "trip-1",
    tripStatus: "IN_PROGRESS",
    driverName: "Ramesh Kumar",
    driverPhone: "9811111111",
    conductorName: "Suresh Pal",
    conductorPhone: "9822222222",
    latitude: 28.6139,
    longitude: 77.209,
    speedKph: 32,
    headingDeg: 90,
    recordedAt: new Date().toISOString(),
    freshnessState: "LIVE",
    providerStatus: "LIVE",
    studentsOnboard: 24,
    nextStopName: "Sector 14",
    estimatedNextArrival: "07:25",
    stopsTimeline: [
      { stopId: "s1", stopName: "Start Depot", stopOrder: 1, scheduledTime: "07:00", actualTime: "07:02", status: "COMPLETED" },
      { stopId: "s2", stopName: "Sector 14", stopOrder: 2, scheduledTime: "07:25", estimatedTime: "07:26", status: "SCHEDULED" },
    ],
  },
  {
    vehicleId: "veh-2",
    vehicleNo: "BUS-02",
    name: "East Express",
    status: "BREAKDOWN",
    routeId: "route-2",
    routeName: "R2 • East Sector",
    tripId: "trip-2",
    tripStatus: "DELAYED",
    driverName: "Dinesh Yadav",
    latitude: null,
    longitude: null,
    recordedAt: null,
    freshnessState: "LOCATION_UNAVAILABLE",
    providerStatus: "NOT_CONFIGURED",
    studentsOnboard: 0,
    stopsTimeline: [],
  },
];

const roots: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

function renderResponsive(
  node: React.ReactElement,
  opts: { width: number; mode?: "light" | "dark"; language?: "en" | "hi" },
) {
  Object.defineProperty(window, "innerWidth", { value: opts.width, writable: true, configurable: true });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const root = createRoot(container);
  act(() => {
    root.render(
      <QueryClientProvider client={qc}>
        <AppThemeProvider preference={opts.mode ?? "light"}>
          <AppLocalizationProvider userLanguage={opts.language ?? "en"}>
            <div style={{ width: `${opts.width}px`, maxWidth: "100%", overflowX: "hidden" }}>{node}</div>
          </AppLocalizationProvider>
        </AppThemeProvider>
      </QueryClientProvider>,
    );
  });
  roots.push({ root, container });
  return {
    container,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

describe("Phase 10 Responsive & Visual Matrix Across All 12 Widths", () => {
  beforeEach(() => {
    useAuthStore.getState().resetAll();
    useAuthStore.getState().setAccessToken("tok-tm-1");
    useAuthStore.getState().setActiveRole("EMPLOYEE");
    useAuthStore.getState().setBootstrap({
      user: { id: "u-tm", fullName: "Rajesh Sharma", email: "tm@arclivo.edu", initials: "RS", twoFactorVerified: true, requiresTwoFactor: false, sessionId: "s1", sessionExpiresAt: new Date(Date.now() + 300000).toISOString() },
      school: { id: "sch-1", name: "Arclivo Public School", shortName: "Arclivo", code: "APS", slug: "aps", status: "ACTIVE", logoUrl: null, accentColorHex: "#1E40AF", darkAccentColorHex: "#60A5FA", defaultLanguage: "en", timezone: "Asia/Kolkata", currency: "INR" },
      branch: { currentBranch: { id: "br-1", name: "Main Campus", code: "MAIN" }, authorizedBranches: [{ id: "br-1", name: "Main Campus", code: "MAIN" }], canSwitchBranch: false, canViewAllBranches: false },
      academicSession: { currentSession: { id: "ses-1", name: "2026-27", isCurrent: true }, availableSessions: [{ id: "ses-1", name: "2026-27", isCurrent: true }], isHistorical: false, isLocked: false },
      workspaces: {
        schools: [],
        availableRoles: ["EMPLOYEE"],
        roleKeys: ["TRANSPORT_MANAGER"],
        roleNames: ["Transport Manager"],
        operationalRoles: { librarian: false, transport: true, hostel: false, inventory: false, reception: false },
        identities: { student: null, employee: { id: "emp-tm", employeeCode: "EMP-01", designation: "Transport Manager", department: "Operations" }, children: [] },
      },
      capabilities: {
        permissions: [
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
        ],
        enabledFeatures: ["transport"],
        mobilePolicy: { offlineDraftsEnabled: true, biometricLockAllowed: false },
      },
      branding: { schoolId: "sch-1", schoolName: "Arclivo Public School", shortName: "Arclivo", logoUrl: null, accentColorHex: "#1E40AF", darkAccentColorHex: "#60A5FA", secondaryColorHex: "#0F172A", splashBackgroundHex: "#1E40AF", appDisplayName: "Arclivo" },
      notifications: { unreadCount: 0, pushEnabled: false },
    } as never);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            success: true,
            data: {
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
                studentsAssigned: 120,
                studentsOnboard: 42,
                availableDrivers: 4,
                pendingComplaints: 2,
                expiringDocuments: 2,
                unresolvedExceptions: 1,
                upcomingEventsCount: 1,
                pendingTasksCount: 2,
              },
              gps: { configured: false, liveVehicleCount: 1, providerNotice: "GPS test notice" },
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
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );
  });

  afterEach(() => {
    while (roots.length > 0) {
      const r = roots.pop();
      try {
        act(() => r?.root.unmount());
      } catch {
        // already unmounted
      }
      r?.container.remove();
    }
    vi.restoreAllMocks();
  });

  it.each(REQUIRED_12_WIDTHS)("renders Interactive Live Map cleanly at width %ipx", (width) => {
    const view = renderResponsive(
      <TransportInteractiveMap
        vehicles={SAMPLE_VEHICLES}
        stops={[
          { id: "st-1", name: "Depot", stopOrder: 1, routeId: "route-1", latitude: 28.61, longitude: 77.2 },
          { id: "st-2", name: "Sector 14", stopOrder: 2, routeId: "route-1", latitude: 28.62, longitude: 77.21 },
        ]}
        providerMessage="Verified GPS test fixture notice"
      />,
      { width, mode: width % 2 === 0 ? "light" : "dark", language: width >= 480 ? "hi" : "en" },
    );
    expect(view.container.querySelector("svg")).not.toBeNull();
    expect(view.container.textContent).toContain("BUS-01");
    expect(view.container.textContent).toContain("BUS-02");
  });

  it("does not color an in-progress vehicle as live when its GPS location is offline", () => {
    const liveVehicle = SAMPLE_VEHICLES[0]!;
    expect(resolveTransportVehicleMarkerColor(liveVehicle)).toBe("#16A34A");
    expect(
      resolveTransportVehicleMarkerColor({
        ...liveVehicle,
        freshnessState: "GPS_OFFLINE",
        providerStatus: "OFFLINE",
      }),
    ).toBe("#64748B");
  });

  it.each(REQUIRED_12_WIDTHS)("renders Transport Home & Offline Banner cleanly at width %ipx", (width) => {
    const view = renderResponsive(
      <>
        <TransportOfflineBanner
          isOffline={true}
          lastSyncedAt="2026-06-01T09:30:00Z"
          queuedDraftCount={2}
          hasStaleGps={true}
        />
        <TransportManagerHomeScreen />
      </>,
      { width, mode: width <= 414 ? "light" : "dark", language: width === 320 || width === 768 ? "hi" : "en" },
    );
    expect(view.container.textContent?.length).toBeGreaterThan(25);
  });

  it.each(REQUIRED_12_WIDTHS)("renders Fleet Hub and Hindi Dark More Screen cleanly at width %ipx", (width) => {
    const fleet = renderResponsive(<TransportFleetHubScreen />, { width, mode: "light", language: "en" });
    expect(fleet.container.textContent).toContain("Fleet");

    const more = renderResponsive(<TransportMoreScreen />, { width, mode: "dark", language: "hi" });
    expect(more.container.textContent).toContain(TRANSPORT_HINDI["More"]);
  });

  it.each(REQUIRED_12_WIDTHS)("renders Interactive Report Charts & Empty State cleanly at width %ipx", (width) => {
    const view = renderResponsive(
      <TransportReportsCharts
        report={{
          generatedAt: "2026-06-01T10:00:00.000Z",
          scopeSummary: "School Fleet (5 vehicles)",
          fleetUtilization: [{ label: "ACTIVE", value: 3 }, { label: "MAINTENANCE", value: 1 }],
          routeStudentLoad: [{ label: "R1 North", value: 35 }],
          fuelEfficiencyByVehicle: [{ label: "BUS-01", value: 8.5, displayValue: "8.5 km/L" }],
          monthlyOperatingCostMinor: [{ label: "BUS-01", value: 1450000 }],
          unavailableNotices: ["Partial refuel entries excluded from km/L average."],
          csvExportText: "Metric,Value\nTotal Vehicles,5",
        }}
      />,
      { width, mode: "light", language: "en" },
    );
    expect(view.container.textContent).toContain("Fleet Availability & Utilization");
    expect(view.container.textContent).toContain("Partial refuel entries excluded");

    const empty = renderResponsive(<TransportReportsCharts report={null} />, { width, mode: "dark", language: "en" });
    expect(empty.container.textContent).toContain("No backend report data loaded yet");
  });

  it.each(REQUIRED_12_WIDTHS)("renders Checklist & Drop Handover Reconciliation Sheets cleanly at width %ipx", (width) => {
    const checklist = renderResponsive(
      <TransportChecklistSheet
        visible
        tripLabel="R-NORTH • MORNING PICKUP"
        vehicleLabel="BUS-01"
        onClose={vi.fn()}
        onSubmit={async () => undefined}
      />,
      { width, mode: width % 2 === 0 ? "light" : "dark", language: width >= 600 ? "hi" : "en" },
    );
    expect(checklist.container.textContent).toContain("BUS-01");

    const recon = renderResponsive(
      <TransportReconciliationSheet
        visible
        tripId="t-drop-1"
        direction="DROP"
        tripLabel="R-NORTH • AFTERNOON DROP"
        checklistCleared
        passengers={[
          {
            studentId: "s-1",
            studentName: "Meera Nair",
            admissionNumber: "ADM-102",
            stopId: "st-1",
            stopName: "Sector 14 Gate",
            earlyDepartureReleased: false,
            authorizedGuardians: [{ relationshipId: "g-1", fullName: "Kavita Nair", relation: "Mother" }],
            latestEventType: "SCHOOL_BOARDED",
          },
        ]}
        events={[{ studentId: "s-1", eventType: "SCHOOL_BOARDED", occurredAt: "2026-06-01T14:00:00Z" }]}
        onClose={vi.fn()}
        onRecordPassengerAction={async () => undefined}
        onCloseTripReconciled={async () => undefined}
      />,
      { width, mode: width % 2 === 0 ? "dark" : "light", language: width <= 390 ? "hi" : "en" },
    );
    expect(recon.container.textContent).toContain("Meera Nair");
  });

  it("validates 12 status badges across Light/Dark & Long Hindi labels plus Landscape viewport", () => {
    const statuses = [
      "AVAILABLE",
      "ON_TRIP",
      "ASSIGNED",
      "SCHEDULED",
      "DELAYED",
      "UNDER_MAINTENANCE",
      "BREAKDOWN",
      "ASSISTANCE_REQUIRED",
      "OUT_OF_SERVICE",
      "RETIRED",
      "GPS_OFFLINE",
      "GUARDIAN_UNAVAILABLE",
    ];
    for (const st of statuses) {
      expect(["green", "blue", "orange", "red", "grey"]).toContain(resolveTransportStatusTone(st));
      const vLight = renderResponsive(<TransportStatusBadge label={st} status={st} isDark={false} />, { width: 390, mode: "light" });
      expect(vLight.container.textContent).toContain(st);
      const vDarkHi = renderResponsive(
        <TransportStatusBadge label={TRANSPORT_HINDI[st] ?? st} status={st} isDark={true} />,
        { width: 844, mode: "dark", language: "hi" },
      );
      expect(vDarkHi.container.textContent?.length).toBeGreaterThan(0);
    }
  });
});
