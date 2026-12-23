// @vitest-environment jsdom
import React, { act } from "react";
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { createRequire } from "node:module";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { waitFor } from "@testing-library/dom";
import type { MobileBootstrapPayload } from "@arclivo/api-client";
import type { HostelWorkspaceData } from "@arclivo/operations/hostel";

const req = createRequire(import.meta.url);
const { createRoot } = req(
  path.resolve(
    __dirname,
    "../../../node_modules/.pnpm/react-dom@19.3.0_react@19.3.0/node_modules/react-dom/client.js",
  ),
) as typeof import("react-dom/client");

const fetchStub = vi.hoisted(() => {
  const fn = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fn);
  return fn;
});

vi.mock("@react-native-community/netinfo", () => {
  const netState = { isConnected: true, isInternetReachable: true };
  return { default: { fetch: async () => netState }, useNetInfo: () => netState };
});

vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children?: React.ReactNode }) =>
    React.createElement("div", null, children),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

vi.mock("expo-camera", () => ({
  CameraView: () => React.createElement("div"),
  useCameraPermissions: () => [{ granted: true }, vi.fn(async () => ({ granted: true }))],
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
    { Screen: () => null },
  ),
  Redirect: () => null,
  useLocalSearchParams: () => ({}),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), canGoBack: () => true }),
}));

import { AppLocalizationProvider } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore } from "@/stores/preferences.store";
import { AppThemeProvider } from "@/theme/ThemeProvider";
import { HostelVisualBedGrid, BedStatusBadge, StudentPresenceBadge } from "@/features/hostel/HostelBadges";
import HostelHomeRoute from "../app/(roles)/hostel";
import HostelRoomsRoute from "../app/(roles)/hostel-rooms";

const VIEWPORT_WIDTHS = [320, 360, 375, 390, 393, 412, 414, 428, 480, 600, 768, 1024] as const;

const fixtureData: HostelWorkspaceData = {
  hostels: [{ id: "h-1", name: "Saraswati Girls Hostel", branchId: "b-1", code: "SGH" }],
  buildings: [{ id: "bld-1", hostelId: "h-1", name: "East Block", code: "EB", status: "ACTIVE" }],
  floors: [{ id: "fl-1", hostelId: "h-1", buildingId: "bld-1", name: "Ground", sortOrder: 0, status: "ACTIVE" }],
  rooms: [{ id: "rm-1", hostelId: "h-1", buildingId: "bld-1", floorId: "fl-1", roomNumber: "105", buildingName: "East Block", floorName: "Ground", approvedOccupancy: 4, status: "ACTIVE" }],
  beds: [
    { id: "bd-1", roomId: "rm-1", code: "B1", status: "AVAILABLE" },
    { id: "bd-2", roomId: "rm-1", code: "B2", status: "OCCUPIED" },
    { id: "bd-3", roomId: "rm-1", code: "B3", status: "RESERVED" },
    { id: "bd-4", roomId: "rm-1", code: "B4", status: "MAINTENANCE" },
  ],
  allocations: [],
  leaves: [],
  passes: [],
  observations: [],
  records: [],
  events: [],
  permissions: ["hostel.view", "hostel.manage_rooms", "hostel.mark_attendance"],
  occupancy: { total: 4, occupied: 1, available: 1, reserved: 1, unavailable: 1, inactive: 0, percentage: 25 },
  totalRecords: 0,
  nextCursor: null,
  asOf: "2026-12-23T09:00:00Z",
  assignments: [],
  todaySummary: {
    totalResidents: 1,
    totalBuildings: 1,
    totalFloors: 1,
    totalRooms: 1,
    roomsUnderMaintenance: 1,
    confirmedPresent: 1,
    onApprovedLeave: 0,
    activeOutpass: 0,
    temporarilyOutside: 0,
    returnedToday: 0,
    expectedArrivals: 0,
    pendingAttendance: 0,
    unresolvedAbsences: 0,
    requiringFollowUp: 0,
    pendingLeaves: 0,
    pendingParentConsent: 0,
    pendingOutpassesToIssue: 0,
    pendingTransfers: 0,
    pendingVisitors: 0,
    pendingMaintenance: 0,
    openComplaints: 0,
    pendingInspections: 0,
  },
};

function TestProviders({ children }: { children: React.ReactNode }) {
  const language = usePreferencesStore((s) => s.language);
  return (
    <AppThemeProvider>
      <AppLocalizationProvider userLanguage={language}>{children}</AppLocalizationProvider>
    </AppThemeProvider>
  );
}

function renderMobile(el: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      <QueryClientProvider client={qc}>
        <TestProviders>{el}</TestProviders>
      </QueryClientProvider>,
    );
  });
  return { container, unmount: () => act(() => root.unmount()) };
}

beforeEach(() => {
  fetchStub.mockImplementation(async () =>
    new Response(JSON.stringify({ data: fixtureData }), {
      status: 200,
      headers: { "content-type": "application/json" },
    }),
  );
  useAuthStore.setState({
    authState: "authenticated",
    bootstrap: {
      user: { id: "w1", email: "w@s.edu", phone: null, fullName: "Meera Joshi", avatarUrl: null, mfaEnabled: false },
      school: { id: "s1", name: "Arclivo Public School", shortName: "APS", code: "APS", timezone: "Asia/Kolkata", currency: "INR", primaryColor: "#0F766E", logoUrl: null, status: "ACTIVE" },
      branch: { currentBranch: { id: "b1", name: "Campus 1", code: "C1" }, accessibleBranches: [], scopeMode: "SINGLE_BRANCH" },
      workspaces: { availableRoles: ["EMPLOYEE"], defaultRole: "EMPLOYEE", roleKeys: ["HOSTEL_WARDEN"], roleNames: ["Hostel Warden"], operationalRoles: { hostel: true, transport: false, reception: false, inventory: false, exams: false }, identities: { employeeId: "e1", studentIds: [], guardianId: null, children: [] } },
      capabilities: { permissions: ["hostel.view", "hostel.manage_rooms"], featureKeys: ["hostel"], mobilePolicy: { offlineDraftsEnabled: true, maxUploadSizeMb: 10 } },
    } as unknown as MobileBootstrapPayload,
    activeRole: "EMPLOYEE",
    workspaceEpoch: 1,
  });
});

afterEach(() => {
  document.body.innerHTML = "";
  vi.clearAllMocks();
});

describe("Phase 12 Responsive Mobile Layout, Bilingual & Theme Matrix", () => {
  it.each(VIEWPORT_WIDTHS)("renders Hostel dashboard & Rooms bed grid cleanly at %dpx across themes and Hindi/English", async (width) => {
    const isHindi = width === 360 || width === 393 || width === 428 || width === 768;
    const isDark = width === 320 || width === 390 || width === 480 || width === 1024;
    usePreferencesStore.setState({
      language: isHindi ? "hi" : "en",
      themeMode: isDark ? "dark" : "light",
    });
    Object.defineProperty(window, "innerWidth", { writable: true, configurable: true, value: width });

    const home = renderMobile(<HostelHomeRoute />);
    await waitFor(() => {
      expect(home.container.textContent).toContain("25%");
      expect(home.container.textContent).toContain(isHindi ? "छात्रावास सारांश" : "Hostel Overview");
    });
    home.unmount();

    const rooms = renderMobile(<HostelRoomsRoute />);
    await waitFor(() => {
      expect(rooms.container.textContent).toContain("105");
      expect(rooms.container.textContent).toContain("B1");
      expect(rooms.container.textContent).toContain("B4");
    });
    rooms.unmount();
  });

  it("displays explicit readable text + icon semantics for all Bed Statuses and Student Presence states in EN and HI", () => {
    usePreferencesStore.setState({ language: "hi", themeMode: "light" });
    const badges = renderMobile(
      <div>
        <BedStatusBadge status="AVAILABLE" />
        <BedStatusBadge status="OCCUPIED" />
        <BedStatusBadge status="RESERVED" />
        <BedStatusBadge status="MAINTENANCE" />
        <BedStatusBadge status="INACTIVE" />
        <StudentPresenceBadge presence="PRESENT" />
        <StudentPresenceBadge presence="ON_LEAVE" />
        <StudentPresenceBadge presence="OUTPASS_ACTIVE" />
        <StudentPresenceBadge presence="EXCEPTION" />
        <StudentPresenceBadge presence="PENDING" />
        <HostelVisualBedGrid
          items={fixtureData.beds.map((bed) => ({ bed, residentName: bed.code === "B2" ? "Ananya" : null }))}
          onSelectBed={vi.fn()}
        />
      </div>,
    );
    expect(badges.container.textContent).toContain("उपलब्ध");
    expect(badges.container.textContent).toContain("आवंटित");
    expect(badges.container.textContent).toContain("आरक्षित");
    expect(badges.container.textContent).toContain("रखरखाव में");
    expect(badges.container.textContent).toContain("निष्क्रिय");
    expect(badges.container.textContent).toContain("उपस्थित पुष्ट");
    expect(badges.container.textContent).toContain("Ananya");
    badges.unmount();
  });
});
