// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { waitFor } from "@testing-library/dom";
import type { MobileBootstrapPayload } from "@arclivo/api-client";

const { mockRouter, mockApiGet, mockApiPost } = vi.hoisted(() => ({
  mockRouter: { push: vi.fn(), replace: vi.fn(), back: vi.fn() },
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
  CameraView: ({ children }: { children?: React.ReactNode }) => React.createElement("div", null, children),
  useCameraPermissions: () => [{ granted: true }, vi.fn(async () => ({ granted: true }))],
}));
vi.mock("@/api/session-client", () => ({
  MobileApiError: class extends Error {},
  mobileApi: { get: mockApiGet, post: mockApiPost, patch: vi.fn(), del: vi.fn() },
  toConciseErrorMessage: (err: unknown) => (err instanceof Error ? err.message : String(err)),
}));

import { AppLocalizationProvider } from "@/localization/i18n";
import { AppThemeProvider } from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore } from "@/stores/preferences.store";
import DriverHomeRoute from "../app/(roles)/driver";
import DriverTripScreen from "../app/(roles)/driver-trip";
import DriverStudentsScreen from "../app/(roles)/driver-students";
import DriverMoreScreen from "../app/(roles)/driver-more";
import DriverEmergencyRoute from "../app/(roles)/driver-emergency";
import DriverFuelRoute from "../app/(roles)/driver-fuel";
import DriverRouteScreen from "../app/(roles)/driver-route";
import DriverAttendanceRoute from "../app/(roles)/driver-attendance";

const ALL_12_WIDTHS = [320, 360, 375, 390, 393, 412, 414, 428, 480, 600, 768, 1024] as const;

const bootstrap: MobileBootstrapPayload = {
  user: {
    id: "u-resp",
    fullName: "Ramesh Kumar",
    email: "driver@school.edu",
    initials: "RK",
    twoFactorVerified: false,
    requiresTwoFactor: false,
    sessionId: "sess-r",
    sessionExpiresAt: "2027-01-01T00:00:00.000Z",
  },
  school: {
    id: "sch-r",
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
  branch: { currentBranch: { id: "br-1", name: "Main Campus", code: "MC" }, authorizedBranches: [], canSwitchBranch: false, canViewAllBranches: false },
  academicSession: { currentSession: { id: "ses-1", name: "2026-27", isCurrent: true }, availableSessions: [], isHistorical: false, isLocked: false },
  workspaces: {
    schools: [],
    availableRoles: ["EMPLOYEE"],
    operationalRoles: { transport: true, librarian: false, hostel: false, inventory: false, reception: false },
    identities: { student: null, employee: { id: "emp-1", employeeCode: "DRV-09" }, children: [] },
    roleKeys: ["TRANSPORT_DRIVER"],
    roleNames: ["Transport Driver"],
  },
  capabilities: {
    permissions: ["transport.view", "transport.record_attendance"],
    enabledFeatures: ["TRANSPORT"],
    mobilePolicy: { biometricLockAllowed: true, offlineDraftsEnabled: true, lowBandwidthDefault: false, pushNotificationsEnabled: true },
  },
  unreadNotificationCount: 0,
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.getState().resetAll();
  useAuthStore.getState().setBootstrap(bootstrap);
  usePreferencesStore.getState().setLanguage("en");
  usePreferencesStore.getState().setThemeMode("light");
  mockApiGet.mockResolvedValue({
    trips: [{ id: "t1", routeId: "r1", vehicleId: "v1", direction: "PICKUP", status: "IN_PROGRESS", tripDate: "2026-12-23", scheduledDepartAt: "2026-12-23T07:15:00.000Z" }],
    locationSharingEnabled: true,
    routes: [{ id: "r1", code: "R-10", name: "North Express", vehicleId: "v1" }],
    vehicles: [{ id: "v1", vehicleNo: "DL-1PC-4410", registrationNo: "DL1PC4410", status: "ASSIGNED", passengerCapacity: 40, odometerKm: 24500, manufacturer: "Tata", model: "Starbus", fuelType: "DIESEL" }],
    allocations: [{ id: "a1", studentId: "s1", routeId: "r1", pickupRouteStopId: "st1", dropRouteStopId: "st1", serviceMode: "BOTH", effectiveFrom: "2026-04-01", effectiveUntil: null }],
    students: [{ id: "s1", preferredDisplayName: "Aarav Sharma", admissionNumber: "ADM-101" }],
    events: [],
    documents: [],
    history: [],
    stops: [{ id: "st1", routeId: "r1", stopOrder: 1, pickupTime: "07:20", dropTime: "14:20", stopId: "p1", name: "Sector 14", latitude: 28.61, longitude: 77.21 }],
    driverProfile: { employeeId: "emp-1", employeeCode: "DRV-09", displayName: "Ramesh Kumar", photoAssetId: null, schoolName: "Arclivo Public School", schoolCode: "APS01", schoolLogoAssetId: null, branchName: "Main", academicSessionName: "2026-27", verification: null },
    conductors: [],
    todayAttendance: null,
    attendanceSummary: { presentDays: 0, lateDays: 0, absentDays: 0, totalRecorded: 0 },
    schoolContacts: [{ roleLabel: "Desk", displayName: "School", phone: "+911123456789" }],
    notifications: [],
    importantAlerts: [],
  });
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container?.parentNode) container.parentNode.removeChild(container);
});

async function mountAtWidth(width: number, element: React.ReactElement, expectedText: string) {
  Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: width });
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  container = document.createElement("div");
  container.style.width = `${width}px`;
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(
      React.createElement(
        QueryClientProvider,
        { client: qc },
        React.createElement(
          AppThemeProvider,
          null,
          React.createElement(AppLocalizationProvider, null, element),
        ),
      ),
    );
  });
  await waitFor(() => expect(container.textContent).toContain(expectedText));
  expect(container.textContent).not.toContain("undefined");
  expect(container.textContent).not.toContain("NaN");
}

describe("Phase 11 Responsive Checks Across All 12 Mobile/Tablet Widths", () => {
  it.each(ALL_12_WIDTHS)("renders DriverHomeView cleanly at %ipx without undefined/NaN", async (width) => {
    await mountAtWidth(width, React.createElement(DriverHomeRoute), "DL-1PC-4410");
  });

  it.each(ALL_12_WIDTHS)("renders DriverTripScreen cleanly at %ipx", async (width) => {
    await mountAtWidth(width, React.createElement(DriverTripScreen), "Pre-Trip Safety Checklist");
  });

  it.each(ALL_12_WIDTHS)("renders DriverStudentsScreen cleanly at %ipx", async (width) => {
    await mountAtWidth(width, React.createElement(DriverStudentsScreen), "Aarav Sharma");
  });

  it.each(ALL_12_WIDTHS)("renders DriverMoreScreen cleanly at %ipx", async (width) => {
    await mountAtWidth(width, React.createElement(DriverMoreScreen), "Emergency SOS Center");
  });

  it.each([320, 375, 412, 768, 1024] as const)("renders DriverEmergencyRoute in Hindi & Dark Mode cleanly at %ipx", async (width) => {
    usePreferencesStore.getState().setLanguage("hi");
    usePreferencesStore.getState().setThemeMode("dark");
    await mountAtWidth(width, React.createElement(DriverEmergencyRoute), "SEND EMERGENCY SOS ALERT");
  });

  it.each([320, 360, 375, 412, 480, 768, 1024] as const)("renders DriverFuelRoute cleanly at %ipx", async (width) => {
    await mountAtWidth(width, React.createElement(DriverFuelRoute), "Record Fuel Entry");
  });

  it.each(ALL_12_WIDTHS)("renders DriverRouteScreen cleanly at %ipx", async (width) => {
    await mountAtWidth(width, React.createElement(DriverRouteScreen), "Sector 14");
  });

  it.each(ALL_12_WIDTHS)("renders DriverAttendanceRoute cleanly at %ipx", async (width) => {
    await mountAtWidth(width, React.createElement(DriverAttendanceRoute), "Check In");
  });
});
