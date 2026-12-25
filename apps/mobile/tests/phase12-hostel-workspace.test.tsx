// @vitest-environment jsdom
import React, { act } from "react";
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { createRequire } from "node:module";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, getQueriesForElement, waitFor } from "@testing-library/dom";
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
  const fn = vi.fn<typeof fetch>(async (input) => {
    throw new Error(`Unmocked fetch in Phase 12 test: ${String(input)}`);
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

vi.mock("expo-camera", () => ({
  CameraView: ({ onBarcodeScanned }: { onBarcodeScanned?: (e: { data: string }) => void }) =>
    React.createElement(
      "div",
      { "data-testid": "expo-camera" },
      React.createElement(
        "button",
        { type: "button", onClick: () => onBarcodeScanned?.({ data: "STUDENT:QR-101" }) },
        "Simulate QR Scan",
      ),
    ),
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

const routerPush = vi.fn();
const routerReplace = vi.fn();
vi.mock("expo-router", () => ({
  Tabs: Object.assign(
    ({ children }: { children?: React.ReactNode }) => React.createElement("div", null, children),
    {
      Screen: ({ name }: { name: string }) => React.createElement("span", { "data-tab-name": name }),
    },
  ),
  Redirect: ({ href }: { href: string }) => React.createElement("div", { "data-href": href }),
  useLocalSearchParams: () => ({}),
  useRouter: () => ({
    push: routerPush,
    replace: routerReplace,
    back: vi.fn(),
    canGoBack: () => true,
  }),
}));

import { AppLocalizationProvider } from "@/localization/i18n";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { isRouteAuthorizedForSession } from "@/navigation/route-policy";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore } from "@/stores/preferences.store";
import { AppThemeProvider } from "@/theme/ThemeProvider";
import { createHostelCapabilities } from "@/features/hostel/hostel-api";
import {
  purgeHostelDrafts,
  saveHostelDraft,
  loadHostelDrafts,
  validateHostelDraft,
} from "@/features/hostel/hostel-offline";
import HostelHomeRoute from "../app/(roles)/hostel";
import HostelRoomsRoute from "../app/(roles)/hostel-rooms";
import HostelAttendanceRoute from "../app/(roles)/hostel-attendance";
import HostelRequestsRoute from "../app/(roles)/hostel-requests";
import HostelMoreRoute from "../app/(roles)/hostel-more";
import HostelBuildingsRoute from "../app/(roles)/hostel-buildings";
import HostelFloorsRoute from "../app/(roles)/hostel-floors";
import HostelAllocateRoute from "../app/(roles)/hostel-allocate";
import HostelTransfersRoute from "../app/(roles)/hostel-transfers";
import HostelStudentsRoute from "../app/(roles)/hostel-students";
import HostelNightRollCallRoute from "../app/(roles)/hostel-night-rollcall";
import HostelQrScanRoute from "../app/(roles)/hostel-qr-scan";
import HostelExceptionsRoute from "../app/(roles)/hostel-exceptions";
import HostelVisitorsRoute from "../app/(roles)/hostel-visitors";
import HostelMessRoute from "../app/(roles)/hostel-mess";
import HostelFeesRoute from "../app/(roles)/hostel-fees";
import HostelMaintenanceRoute from "../app/(roles)/hostel-maintenance";
import HostelInventoryRoute from "../app/(roles)/hostel-inventory";
import HostelSafetyRoute from "../app/(roles)/hostel-safety";
import HostelStaffRoute from "../app/(roles)/hostel-staff";
import HostelReportsRoute from "../app/(roles)/hostel-reports";
import HostelNotificationsRoute from "../app/(roles)/hostel-notifications";
import HostelSettingsRoute from "../app/(roles)/hostel-settings";

const HOSTEL_ID = "10000000-0000-4000-8000-000000000001";
const BUILDING_ID = "20000000-0000-4000-8000-000000000001";
const FLOOR_ID = "30000000-0000-4000-8000-000000000001";
const ROOM_ID = "40000000-0000-4000-8000-000000000001";
const BED_1 = "50000000-0000-4000-8000-000000000001";
const BED_2 = "50000000-0000-4000-8000-000000000002";
const ALLOC_ID = "60000000-0000-4000-8000-000000000001";
const STUDENT_ID = "70000000-0000-4000-8000-000000000001";
const LEAVE_ID = "80000000-0000-4000-8000-000000000001";
const PASS_ID = "90000000-0000-4000-8000-000000000001";

function buildHostelBootstrap(perms: string[]): MobileBootstrapPayload {
  return {
    user: {
      id: "user-warden-1",
      email: "warden@school.edu",
      phone: "+919800000001",
      fullName: "Rajendra Verma",
      avatarUrl: null,
      mfaEnabled: false,
    },
    school: {
      id: "school-1",
      name: "Arclivo Public School",
      shortName: "APS",
      code: "APS",
      timezone: "Asia/Kolkata",
      currency: "INR",
      primaryColor: "#1E40AF",
      logoUrl: null,
      status: "ACTIVE",
    },
    branch: {
      currentBranch: { id: "branch-1", name: "Main Campus", code: "MAIN" },
      accessibleBranches: [{ id: "branch-1", name: "Main Campus", code: "MAIN" }],
      scopeMode: "SINGLE_BRANCH",
    },
    workspaces: {
      availableRoles: ["EMPLOYEE"],
      defaultRole: "EMPLOYEE",
      roleKeys: ["HOSTEL_WARDEN"],
      roleNames: ["Hostel Warden"],
      operationalRoles: { hostel: true, transport: false, reception: false, inventory: false, exams: false },
      identities: { employeeId: "emp-w1", studentIds: [], guardianId: null, children: [] },
    },
    capabilities: {
      permissions: perms,
      featureKeys: ["hostel", "attendance", "messaging"],
      mobilePolicy: { offlineDraftsEnabled: true, maxUploadSizeMb: 10 },
    },
  } as unknown as MobileBootstrapPayload;
}

const fullPermissions = [
  "hostel.view",
  "hostel.manage_rooms",
  "hostel.allocate",
  "hostel.transfer",
  "hostel.mark_attendance",
  "hostel.approve_leave",
  "hostel.issue_outpass",
  "hostel.manage_visitors",
  "hostel.manage_mess",
  "hostel.view_fees",
  "hostel.inspect_and_maintain",
  "hostel.manage_inventory",
  "hostel.manage_complaints",
  "hostel.manage_discipline",
  "hostel.manage_sensitive",
  "hostel.manage_emergency",
  "hostel.manage_staff",
  "hostel.manage_notices",
  "hostel.view_reports",
  "hostel.export",
];

const workspaceFixture: HostelWorkspaceData = {
  hostels: [{ id: HOSTEL_ID, name: "Tagore Boys Hostel", branchId: "branch-1", code: "TBH" }],
  buildings: [{ id: BUILDING_ID, hostelId: HOSTEL_ID, name: "North Wing", code: "NW", status: "ACTIVE" }],
  floors: [{ id: FLOOR_ID, hostelId: HOSTEL_ID, buildingId: BUILDING_ID, name: "First Floor", sortOrder: 1, status: "ACTIVE" }],
  rooms: [
    {
      id: ROOM_ID,
      hostelId: HOSTEL_ID,
      buildingId: BUILDING_ID,
      floorId: FLOOR_ID,
      roomNumber: "101",
      buildingName: "North Wing",
      floorName: "First Floor",
      approvedOccupancy: 2,
      status: "ACTIVE",
    },
  ],
  beds: [
    { id: BED_1, roomId: ROOM_ID, code: "B1", status: "OCCUPIED" },
    { id: BED_2, roomId: ROOM_ID, code: "B2", status: "AVAILABLE" },
  ],
  allocations: [
    {
      id: ALLOC_ID,
      studentId: STUDENT_ID,
      academicSessionId: "sess-1",
      hostelId: HOSTEL_ID,
      roomId: ROOM_ID,
      bedId: BED_1,
      effectiveFrom: "2026-04-01",
      effectiveUntil: null,
      checkedIn: true,
      student: { id: STUDENT_ID, firstName: "Kabir", lastName: "Patel", admissionNumber: "ADM-501" },
    },
  ],
  leaves: [
    {
      id: LEAVE_ID,
      allocationId: ALLOC_ID,
      studentId: STUDENT_ID,
      status: "PENDING",
      guardianRelationshipId: "rel-1",
      guardianAuthorizedAt: "2026-12-22T09:00:00Z",
      reason: "Family ceremony",
      destination: "Jaipur",
      departureAt: "2026-12-24T09:00:00Z",
      returnBy: "2026-12-26T18:00:00Z",
    },
  ],
  passes: [
    {
      id: PASS_ID,
      leaveRequestId: LEAVE_ID,
      passNumber: "GP-9001",
      status: "APPROVED",
      pickupPersonName: "Suresh Patel",
      purpose: "Family ceremony",
      validUntil: new Date(Date.now() + 86_400_000).toISOString(),
      releasedAt: null,
      returnedAt: null,
    },
  ],
  observations: [],
  records: [
    {
      id: "rec-maint-1",
      kind: "MAINTENANCE",
      hostelId: HOSTEL_ID,
      roomId: ROOM_ID,
      studentId: null,
      allocationId: null,
      title: "Fix ceiling fan bearing",
      status: "SUBMITTED",
      priority: "HIGH",
      version: 1,
      dueAt: null,
      assignedUserId: null,
      createdAt: "2026-12-22T10:00:00Z",
      payload: { request: { description: "Bearing squeaking loudly" } },
    },
  ],
  events: [],
  permissions: fullPermissions,
  occupancy: {
    total: 2,
    occupied: 1,
    available: 1,
    reserved: 0,
    unavailable: 0,
    inactive: 0,
    percentage: 50,
  },
  totalRecords: 1,
  nextCursor: null,
  asOf: "2026-12-23T08:00:00Z",
  assignments: [],
  wardenProfile: {
    employeeId: "emp-w1",
    employeeCode: "WRD-01",
    displayName: "Rajendra Verma",
    photoAssetId: null,
    schoolName: "Arclivo Public School",
    schoolShortName: "APS",
    schoolCode: "APS",
    schoolLogoUrl: null,
    branchName: "Main Campus",
    academicSessionName: "2026-27",
  },
  staffDirectory: [
    {
      userId: "user-warden-1",
      employeeId: "emp-w1",
      employeeCode: "WRD-01",
      displayName: "Rajendra Verma",
      designation: "Senior Hostel Warden",
      phone: "+919800000001",
      hostelId: HOSTEL_ID,
      buildingId: null,
      floorId: null,
      attendanceToday: "PRESENT",
      onApprovedLeave: false,
    },
  ],
  studentDetails: [
    {
      studentId: STUDENT_ID,
      firstName: "Kabir",
      lastName: "Patel",
      displayName: "Kabir Patel",
      admissionNumber: "ADM-501",
      className: "Class 11",
      sectionName: "B",
      gender: "MALE",
      photoAssetId: null,
      guardians: [
        {
          relationshipId: "rel-1",
          fullName: "Suresh Patel",
          relationshipType: "Father",
          phone: "+919811111111",
          isPrimary: true,
          isAuthorizedPickup: true,
        },
      ],
    },
  ],
  todaySummary: {
    totalResidents: 1,
    totalBuildings: 1,
    totalFloors: 1,
    totalRooms: 1,
    roomsUnderMaintenance: 0,
    confirmedPresent: 0,
    onApprovedLeave: 0,
    activeOutpass: 0,
    temporarilyOutside: 0,
    returnedToday: 0,
    expectedArrivals: 0,
    pendingAttendance: 1,
    unresolvedAbsences: 0,
    requiringFollowUp: 0,
    pendingLeaves: 1,
    pendingParentConsent: 0,
    pendingOutpassesToIssue: 0,
    pendingTransfers: 0,
    pendingVisitors: 0,
    pendingMaintenance: 1,
    openComplaints: 0,
    pendingInspections: 0,
  },
  importantAlerts: [
    {
      id: "al-1",
      code: "MISSING_NIGHT_ROLL_CALL",
      severity: "HIGH",
      titleEn: "Night roll call pending",
      titleHi: "रात्रि हाजिरी बाकी",
      detailEn: "1 student pending verification",
      detailHi: "1 विद्यार्थी सत्यापन बाकी",
      targetTab: "attendance",
      targetScreen: "night-rollcall",
      count: 1,
    },
  ],
  messSummary: {
    enrolledCount: 1,
    approvedLeaveCount: 0,
    activeOutpassCount: 0,
    temporaryExclusions: 0,
    expectedMealCount: 1,
    pendingMessComplaints: 0,
  },
  attendanceHistory: [
    {
      date: "2026-12-22",
      session: "NIGHT",
      total: 1,
      present: 1,
      absent: 0,
      onLeave: 0,
      outpass: 0,
      pending: 0,
      locked: true,
    },
  ],
  hostelNotifications: [
    {
      id: "hn-1",
      category: "hostel",
      severity: "HIGH",
      title: "Leave request submitted",
      body: "Aarav/Kabir leave request awaits warden review.",
      createdAt: "2026-12-23T07:00:00Z",
      readAt: null,
      actionHref: null,
      entityId: LEAVE_ID,
    },
  ],
  employeeSelfSummary: {
    attendanceToday: "PRESENT",
    firstCheckInAt: "2026-12-23T06:30:00Z",
    lastCheckOutAt: null,
    leaveBalances: [{ id: "lb-1", code: "CL", name: "Casual Leave", availableDays: 6 }],
    pendingTasksCount: 2,
  },
};

function stubHostelFetch() {
  fetchStub.mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes("/api/v1/school/hostel/workspace/integrations")) {
      return new Response(
        JSON.stringify({
          data: {
            fees: [
              {
                id: "fee-1",
                studentId: STUDENT_ID,
                category: "HOSTEL_TERM",
                description: "Quarter 3 Boarding Fee",
                amountMinor: "240000",
                invoiceNumber: "INV-2026-77",
                invoiceStatus: "PAID",
                dueDate: "2026-12-30",
                currency: "INR",
              },
            ],
            items: [{ id: "inv-item-1", name: "Single Foam Mattress", unitCode: "PCS" }],
            warehouses: [{ id: "wh-1", name: "Central Store" }],
            requests: [{ id: "inv-req-1", reason: "2 mattresses for Room 101", status: "APPROVED", createdAt: "2026-12-20T09:00:00Z" }],
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (url.includes("/api/v1/school/operations/eligible-students")) {
      return new Response(
        JSON.stringify({
          data: {
            students: [
              {
                id: "stu-new-1",
                firstName: "Rohan",
                lastName: "Verma",
                preferredDisplayName: "Rohan Verma",
                admissionNumber: "ADM-509",
                enrollment: { className: "Class 9", sectionName: "A" },
              },
            ],
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (url.includes("/api/v1/school/hostel/workspace/student-card")) {
      return new Response(
        JSON.stringify({
          data: {
            allocationId: ALLOC_ID,
            studentId: STUDENT_ID,
            studentName: "Kabir Patel",
            admissionNumber: "ADM-501",
            roomNumber: "101",
            bedCode: "B1",
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (url.includes("/api/v1/school/hostel/workspace")) {
      return new Response(JSON.stringify({ data: workspaceFixture }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    return new Response(JSON.stringify({ data: { ok: true } }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  });
}

function TestProviders({ children }: { children: React.ReactNode }) {
  const language = usePreferencesStore((s) => s.language);
  return (
    <AppThemeProvider>
      <AppLocalizationProvider userLanguage={language}>{children}</AppLocalizationProvider>
    </AppThemeProvider>
  );
}

function renderWithHostelProviders(el: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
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
  return {
    container,
    queries: getQueriesForElement(container),
    unmount: () => act(() => root.unmount()),
  };
}

beforeEach(async () => {
  await purgeHostelDrafts();
  usePreferencesStore.setState({ language: "en", themeMode: "light" });
  useAuthStore.setState({
    authState: "authenticated",
    bootstrap: buildHostelBootstrap(fullPermissions),
    activeRole: "EMPLOYEE",
    workspaceEpoch: 1,
  });
  stubHostelFetch();
});

afterEach(() => {
  document.body.innerHTML = "";
  vi.clearAllMocks();
});

describe("Phase 12 Hostel Warden Mobile Workspace & Security", () => {
  it("enforces role and route isolation preventing Student, Parent, and Teacher access", () => {
    const warden = buildHostelBootstrap(fullPermissions);
    expect(homeRouteForRole("EMPLOYEE", warden)).toBe("/(roles)/hostel");
    expect(isRouteAuthorizedForSession("/(roles)/hostel", warden, "EMPLOYEE")).toBe(true);
    expect(isRouteAuthorizedForSession("/(roles)/hostel-night-rollcall", warden, "EMPLOYEE")).toBe(true);
    expect(isRouteAuthorizedForSession("/(roles)/hostel-safety", warden, "EMPLOYEE")).toBe(true);

    const unauthorizedEmp = buildHostelBootstrap(["attendance.mark"]);
    unauthorizedEmp.workspaces.operationalRoles.hostel = false;
    expect(isRouteAuthorizedForSession("/(roles)/hostel", unauthorizedEmp, "EMPLOYEE")).toBe(false);

    const studentBoot = buildHostelBootstrap([]);
    studentBoot.workspaces.availableRoles = ["STUDENT"];
    expect(isRouteAuthorizedForSession("/(roles)/hostel", studentBoot, "STUDENT")).toBe(false);

    const parentBoot = buildHostelBootstrap([]);
    parentBoot.workspaces.availableRoles = ["PARENT"];
    expect(isRouteAuthorizedForSession("/(roles)/hostel", parentBoot, "PARENT")).toBe(false);

    const caps = createHostelCapabilities(["hostel.view"]);
    expect(caps.canViewHostel).toBe(true);
    expect(caps.canManageSensitive).toBe(false);
    expect(caps.canViewFees).toBe(false);
    expect(caps.canAllocate).toBe(false);
  });

  it("renders branded Home dashboard with Occupancy %, Today Status, Important Alerts, and Hindi switching", async () => {
    const view = renderWithHostelProviders(<HostelHomeRoute />);
    await waitFor(() => {
      expect(view.container.textContent).toContain("50%");
      expect(view.container.textContent).toContain("Tagore Boys Hostel");
      expect(view.container.textContent).toContain("Night roll call pending");
      expect(view.container.textContent).toContain("Pending Responsibilities");
    });

    const langBtn = view.queries.getByLabelText("Switch language");
    act(() => {
      fireEvent.click(langBtn);
    });
    await waitFor(() => {
      expect(view.container.textContent).toContain("छात्रावास सारांश");
      expect(view.container.textContent).toContain("रात्रि हाजिरी बाकी");
    });
    view.unmount();
  });

  it("renders all primary tabs & specialized modular Hostel screens cleanly", async () => {
    const routes = [
      { El: HostelRoomsRoute, expectText: "Room 101" },
      { El: HostelBuildingsRoute, expectText: "North Wing (NW)" },
      { El: HostelFloorsRoute, expectText: "First Floor" },
      { El: HostelAllocateRoute, expectText: "New Student Hostel Allocation" },
      { El: HostelTransfersRoute, expectText: "Permanent room transfer" },
      { El: HostelStudentsRoute, expectText: "Kabir Patel" },
      { El: HostelAttendanceRoute, expectText: "Kabir Patel" },
      { El: HostelNightRollCallRoute, expectText: "Rooms Verified" },
      { El: HostelQrScanRoute, expectText: "Scan student QR" },
      { El: HostelExceptionsRoute, expectText: "Overdue Outpass Returns" },
      { El: HostelRequestsRoute, expectText: "Jaipur" },
      { El: HostelVisitorsRoute, expectText: "Register Visitor" },
      { El: HostelMoreRoute, expectText: "Reports & Analytics" },
      { El: HostelMessRoute, expectText: "Expected Meals" },
      { El: HostelFeesRoute, expectText: "INV-2026-77" },
      { El: HostelMaintenanceRoute, expectText: "Fix ceiling fan bearing" },
      { El: HostelInventoryRoute, expectText: "Single Foam Mattress" },
      { El: HostelSafetyRoute, expectText: "Complaints" },
      { El: HostelStaffRoute, expectText: "Rajendra Verma" },
      { El: HostelReportsRoute, expectText: "Export CSV" },
      { El: HostelNotificationsRoute, expectText: "Leave request submitted" },
      { El: HostelSettingsRoute, expectText: "Sign out" },
    ];

    for (const item of routes) {
      const El = item.El;
      const view = renderWithHostelProviders(<El />);
      await waitFor(() => {
        expect(view.container.textContent).toContain(item.expectText);
      });
      view.unmount();
    }
  });

  it("prevents unsafe offline queuing for leave approvals & confidential records while preserving attendance drafts", async () => {
    expect(() =>
      validateHostelDraft("/api/v1/school/hostel/leave-requests", { allocationId: ALLOC_ID }),
    ).toThrow("online authorized session");

    expect(() =>
      validateHostelDraft("/api/v1/school/hostel/workspace", {
        hostelId: HOSTEL_ID,
        kind: "INSPECTION",
        title: "Sensitive inspection",
        description: "Detailed room notes",
        priority: "HIGH",
        confidential: true,
        concernsAssignedWarden: false,
        attachments: [],
        data: {},
        idempotencyKey: "draft-unsafe-1",
      }),
    ).toThrow("Confidential records");

    await saveHostelDraft({
      scope: "school-1:user-warden-1:branch-1",
      path: "/api/v1/school/hostel/workspace/attendance",
      body: {
        hostelId: HOSTEL_ID,
        date: "2026-12-23",
        session: "NIGHT",
        observations: [{ allocationId: ALLOC_ID, status: "PRESENT", expectedVersion: 0 }],
        idempotencyKey: "night-draft-1234",
      },
      savedAt: "2026-12-23T21:00:00.000Z",
    });

    const drafts = await loadHostelDrafts("school-1:user-warden-1:branch-1");
    expect(drafts).toHaveLength(1);
    expect(drafts[0]?.draft.status).toBe("PENDING_SYNC");
  });

  it("scans student QR and records resident lookup state cleanly", async () => {
    const view = renderWithHostelProviders(<HostelQrScanRoute />);
    await waitFor(() => {
      expect(view.container.textContent).toContain("Scan student QR");
    });

    act(() => {
      fireEvent.click(view.queries.getByText("Scan student QR"));
    });
    await waitFor(() => {
      expect(view.queries.getByTestId("expo-camera")).toBeTruthy();
    });
    act(() => {
      fireEvent.click(view.queries.getByText("Simulate QR Scan"));
    });
    await waitFor(() => {
      expect(view.container.textContent).toContain("RECORDED");
      expect(view.container.textContent).toContain("Kabir Patel");
    });
    view.unmount();
  });

  it("unlocks full HOSTEL_WARDEN capabilities from real backend permission strings", () => {
    const backendWardenGrants = [
      "hostel.view",
      "hostel.manage_rooms",
      "hostel.assign_beds",
      "hostel.manage_residents",
      "hostel.mark_attendance",
      "hostel.manage_operations",
      "hostel.manage_sensitive",
      "hostel.manage_mess",
      "hostel.view_fees",
      "hostel.communicate",
      "hostel.export",
    ];
    const caps = createHostelCapabilities(backendWardenGrants);
    expect(caps.canViewHostel).toBe(true);
    expect(caps.canManageRooms).toBe(true);
    expect(caps.canAllocate).toBe(true);
    expect(caps.canTransfer).toBe(true);
    expect(caps.canMarkAttendance).toBe(true);
    expect(caps.canApproveLeave).toBe(true);
    expect(caps.canIssueOutpass).toBe(true);
    expect(caps.canManageVisitors).toBe(true);
    expect(caps.canInspectMaintenance).toBe(true);
    expect(caps.canManageInventory).toBe(false);
    expect(caps.canManageComplaints).toBe(false);
    expect(caps.canManageDiscipline).toBe(true);
    expect(caps.canManageSensitive).toBe(true);
    expect(caps.canManageEmergency).toBe(true);
    expect(caps.canManageStaff).toBe(true);
    expect(caps.canManageNotices).toBe(true);
    expect(caps.canManageMess).toBe(true);
    expect(caps.canViewFees).toBe(true);
    expect(caps.canExportReports).toBe(true);
  });

  it("displays UNDER_MAINTENANCE beds cleanly and blocks non-ACTIVE rooms during allocation", async () => {
    const originalBeds = [...workspaceFixture.beds];
    const originalRooms = [...workspaceFixture.rooms];
    workspaceFixture.rooms.push({
      id: "40000000-0000-4000-8000-000000000099",
      hostelId: HOSTEL_ID,
      buildingId: BUILDING_ID,
      floorId: FLOOR_ID,
      roomNumber: "999",
      buildingName: "North Wing",
      floorName: "First Floor",
      approvedOccupancy: 1,
      status: "UNDER_MAINTENANCE",
    });
    workspaceFixture.beds.push({
      id: "50000000-0000-4000-8000-000000000099",
      roomId: ROOM_ID,
      code: "B99",
      status: "UNDER_MAINTENANCE",
    });
    try {
      const roomsView = renderWithHostelProviders(<HostelRoomsRoute />);
      await waitFor(() => {
        expect(roomsView.container.textContent).toContain("B99");
        expect(roomsView.container.textContent).toContain("Under maintenance");
      });
      roomsView.unmount();

      const allocView = renderWithHostelProviders(<HostelAllocateRoute />);
      const roomSelectTrigger = await allocView.queries.findByLabelText(/Select available room:/);
      act(() => {
        fireEvent.click(roomSelectTrigger);
      });
      await waitFor(() => {
        expect(allocView.container.textContent).toContain("Room 101");
      });
      expect(allocView.container.textContent).not.toContain("Room 999");
      allocView.unmount();
    } finally {
      workspaceFixture.beds.length = 0;
      workspaceFixture.beds.push(...originalBeds);
      workspaceFixture.rooms.length = 0;
      workspaceFixture.rooms.push(...originalRooms);
    }
  });

  it("submits real backend leave decision and gate-pass handover endpoints without calling removed endpoints", async () => {
    const reqView = renderWithHostelProviders(<HostelRequestsRoute />);
    await waitFor(() => {
      expect(reqView.container.textContent).toContain("Jaipur");
    });

    act(() => {
      fireEvent.click(reqView.queries.getByText("Approve"));
    });
    const confirmBtn = await reqView.queries.findByText("Confirm");
    act(() => {
      fireEvent.click(confirmBtn);
    });
    await waitFor(() => {
      expect(fetchStub).toHaveBeenCalledWith(
        expect.stringContaining(`/api/v1/school/hostel/leave-requests/${LEAVE_ID}/decision`),
        expect.objectContaining({ method: "PATCH" }),
      );
    });

    act(() => {
      fireEvent.click(reqView.queries.getByText(/Outpasses & Handover/));
    });
    await waitFor(() => {
      expect(reqView.container.textContent).toContain("GP-9001");
    });
    act(() => {
      fireEvent.click(reqView.queries.getByText("Verify & Handover"));
    });
    const releaseBtn = await reqView.queries.findByText("Confirm Identity & Release Student");
    act(() => {
      fireEvent.click(releaseBtn);
    });
    await waitFor(() => {
      expect(fetchStub).toHaveBeenCalledWith(
        expect.stringContaining(`/api/v1/school/hostel/gate-passes/${PASS_ID}/release`),
        expect.objectContaining({ method: "POST" }),
      );
    });
    expect(
      fetchStub.mock.calls.some(([url]) => String(url).includes("/workspace/facilities") || String(url).includes("/workspace/resident")),
    ).toBe(false);
    reqView.unmount();
  });
});
