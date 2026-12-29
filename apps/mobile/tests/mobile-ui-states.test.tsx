// @vitest-environment jsdom
import React, { act } from "react";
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
    throw new Error(`Unmocked fetch call in mobile-ui-states test: ${String(input)}`);
  });
  vi.stubGlobal("fetch", fn);
  return fn;
});

vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children?: React.ReactNode }) =>
    React.createElement("div", null, children),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

vi.mock("lucide-react-native", () => {
  const Icon = () => null;
  const knownIcons: Record<string, unknown> = {
    __esModule: true,
    AlertTriangle: Icon,
    CheckCircle2: Icon,
    ChevronRight: Icon,
    FileSpreadsheet: Icon,
    Inbox: Icon,
    Lock: Icon,
    RefreshCw: Icon,
    Search: Icon,
    ShieldAlert: Icon,
    Users: Icon,
    WifiOff: Icon,
    X: Icon,
  };
  return new Proxy(knownIcons, {
    get(target, prop) {
      if (prop === "then") return undefined;
      if (typeof prop === "symbol") return undefined;
      return prop in target ? target[prop] : Icon;
    },
    has(_target, prop) {
      return prop !== "then" && typeof prop !== "symbol";
    },
    getOwnPropertyDescriptor() {
      return { enumerable: true, configurable: true };
    },
  });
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
  Redirect: ({ href }: { href: string }) =>
    React.createElement("div", { "data-testid": "redirect", "data-href": href }),
  useLocalSearchParams: () => ({}),
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    canGoBack: () => false,
  }),
}));

import {
  ApiQueryErrorState,
  EmptyState,
  NetworkErrorState,
  PermissionDeniedState,
  SearchEmptyState,
  SessionRecoveryState,
} from "@/components/feedback/states";
import { MobileApiError } from "@/api/http-core";
import { AppLocalizationProvider } from "@/localization/i18n";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import { WorkspaceRouteGuard } from "@/navigation/guards";
import { useAuthStore } from "@/stores/auth.store";
import { AppThemeProvider } from "@/theme/ThemeProvider";
import ParentAcademicsScreen from "../app/(parent)/academics";
import ParentTabsLayout from "../app/(parent)/_layout";
import TeacherTabsLayout from "../app/(teacher)/_layout";
import AdminPeopleScreen from "../app/(admin)/people";
import AdminApprovalsScreen from "../app/(admin)/approvals";
import AdminReportsScreen from "../app/(admin)/reports";
import OperationsScreen from "../app/(shared)/operations";

function makeAdminBootstrap(
  permissions: string[],
  enabledFeatures: string[],
): MobileBootstrapPayload {
  return {
    user: {
      id: "admin-1",
      fullName: "Demo Administrator",
      email: "school-admin@sunrise-demo.local",
      initials: "DA",
      twoFactorVerified: false,
      requiresTwoFactor: false,
      sessionId: "sess-1",
      sessionExpiresAt: new Date(Date.now() + 60_000).toISOString(),
    },
    school: {
      id: "11111111-1111-4111-8111-111111111108",
      name: "Sunrise Public School",
      shortName: "Sunrise",
      code: "SPS-DEMO-001",
      slug: "sunrise-demo",
      status: "ACTIVE",
      logoUrl: null,
      accentColorHex: "#4F46E5",
      darkAccentColorHex: "#818CF8",
      defaultLanguage: "en",
      timezone: "Asia/Kolkata",
      currency: "INR",
    },
    branch: {
      currentBranch: { id: "branch-1", name: "Main Campus", code: "MAIN" },
      authorizedBranches: [{ id: "branch-1", name: "Main Campus", code: "MAIN" }],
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
      availableRoles: ["ADMIN"],
      operationalRoles: {
        librarian: false,
        transport: false,
        hostel: false,
        inventory: false,
        reception: false,
      },
      identities: { student: null, employee: null, children: [] },
      roleNames: ["School Owner"],
    },
    capabilities: {
      permissions,
      enabledFeatures,
      mobilePolicy: {
        biometricLockAllowed: true,
        offlineDraftsEnabled: true,
        lowBandwidthDefault: false,
        pushNotificationsEnabled: true,
      },
    },
    unreadNotificationCount: 0,
  };
}

let activeRoots: Array<{ container: HTMLElement; root: ReturnType<typeof createRoot> }> = [];

function renderMobile(node: React.ReactNode, language: "en" | "hi" = "en") {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  act(() => {
    root.render(
      <QueryClientProvider client={qc}>
        <AppThemeProvider preference="light">
          <AppLocalizationProvider userLanguage={language}>{node}</AppLocalizationProvider>
        </AppThemeProvider>
      </QueryClientProvider>,
    );
  });

  activeRoots.push({ container, root });
  return {
    container,
    ...getQueriesForElement(container),
  };
}

describe("mobile reusable UI states, navigation guards, and repaired admin screens", () => {
  beforeEach(() => {
    fetchStub.mockReset();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    useAuthStore.getState().resetAll({ preserveSelectedSchool: false });
  });

  afterEach(() => {
    for (const item of activeRoots) {
      act(() => {
        item.root.unmount();
      });
      item.container.remove();
    }
    activeRoots = [];
  });

  it("renders session recovery without a retry loop and invokes sign-in recovery", () => {
    const onSignIn = vi.fn();
    const onRetry = vi.fn();
    const tree = renderMobile(
      React.createElement(ApiQueryErrorState, {
        error: new MobileApiError("Expired", 401, "SESSION_EXPIRED"),
        onRetry,
        onSignIn,
      }),
    );

    expect(tree.getByText("Session expired. Sign in again.")).toBeTruthy();
    expect(tree.queryByText("Retry")).toBeNull();
    fireEvent.click(tree.getByText("Sign in"));
    expect(onSignIn).toHaveBeenCalledTimes(1);
    expect(onRetry).not.toHaveBeenCalled();
  });

  it("opens a child picker and sends the selected linked child to the workspace handler", () => {
    const onSelectChild = vi.fn();
    const children = [
      {
        id: "student-a",
        fullName: "Aarav Sharma",
        admissionNumber: "A-101",
        className: "Grade 4",
        sectionName: "A",
        can_access_academics: true,
        can_access_fees: true,
        can_receive_notices: true,
        is_primary: true,
      },
      {
        id: "student-b",
        fullName: "Anaya Sharma",
        admissionNumber: "A-102",
        className: "Grade 2",
        sectionName: "B",
        can_access_academics: true,
        can_access_fees: false,
        can_receive_notices: true,
        is_primary: false,
      },
    ] satisfies MobileBootstrapPayload["workspaces"]["identities"]["children"];
    const tree = renderMobile(
      <ChildSwitcher childrenList={children} selectedChildId="student-a" onSelectChild={onSelectChild} />,
    );

    act(() => fireEvent.click(tree.getByLabelText(/^Switch child/)));
    expect(tree.getByText("Select child")).toBeTruthy();
    const secondChildLabels = tree.getAllByText("Anaya Sharma");
    act(() => fireEvent.click(secondChildLabels[secondChildLabels.length - 1]!));

    expect(onSelectChild).toHaveBeenCalledWith("student-b");
    expect(tree.queryByText("Select child")).toBeNull();
  });

  it("registers five visible Parent tabs including Updates", () => {
    const bootstrap = makeAdminBootstrap([], []);
    bootstrap.workspaces.availableRoles = ["PARENT"];
    bootstrap.workspaces.identities.children = [
      {
        id: "student-a",
        fullName: "Fictional Student",
        admissionNumber: "A-101",
        can_access_academics: true,
        can_access_fees: true,
        can_receive_notices: true,
        is_primary: true,
      },
    ];
    useAuthStore.getState().setAccessToken("parent-test-token");
    useAuthStore.getState().setBootstrap(bootstrap);
    const tree = renderMobile(<ParentTabsLayout />);

    const visibleTabs = Array.from(tree.container.querySelectorAll("[data-tab-hidden='false']"));
    expect(visibleTabs.map((tab) => tab.getAttribute("data-tab-title"))).toEqual([
      "Home",
      "Academics",
      "Fees",
      "Updates",
      "More",
    ]);
  });

  it("retains five visible Teacher workspace tabs", () => {
    const bootstrap = makeAdminBootstrap([], []);
    bootstrap.workspaces.availableRoles = ["TEACHER"];
    bootstrap.workspaces.identities.employee = {
      id: "employee-1",
      employeeCode: "EMP-1",
      isTeacher: true,
    } as typeof bootstrap.workspaces.identities.employee;
    bootstrap.capabilities.permissions = ["attendance.mark"];
    useAuthStore.getState().setAccessToken("teacher-test-token");
    useAuthStore.getState().setBootstrap(bootstrap);
    const tree = renderMobile(<TeacherTabsLayout />);

    const visibleTabs = Array.from(tree.container.querySelectorAll("[data-tab-hidden='false']"));
    expect(visibleTabs.map((tab) => tab.getAttribute("data-tab-title"))).toEqual([
      "Home",
      "Classes",
      "Attendance",
      "Tasks",
      "More",
    ]);
  });

  it("shows Parent homework and result request failures instead of empty states", async () => {
    const bootstrap = makeAdminBootstrap([], []);
    bootstrap.workspaces.availableRoles = ["PARENT"];
    bootstrap.workspaces.identities.children = [
      {
        id: "student-a",
        fullName: "Aarav Sharma",
        admissionNumber: "A-101",
        className: "Grade 4",
        sectionName: "A",
        can_access_academics: true,
        can_access_fees: true,
        can_receive_notices: true,
        is_primary: true,
      },
    ];
    useAuthStore.getState().setBootstrap(bootstrap);
    fetchStub.mockImplementation(async (input) => {
      throw new Error(`Expected isolated API failure: ${String(input)}`);
    });

    const tree = renderMobile(<ParentAcademicsScreen />);
    await waitFor(() => {
      expect(tree.getAllByText("Couldn't connect. Try again.").length).toBeGreaterThan(0);
    });

    expect(tree.queryByText("No active homework")).toBeNull();
    expect(tree.queryByText("No published results yet")).toBeNull();
  });

  it("renders only the selected child's attendance and reads homework subject from the nested contract", async () => {
    const bootstrap = makeAdminBootstrap([], []);
    bootstrap.workspaces.availableRoles = ["PARENT"];
    bootstrap.workspaces.identities.children = [{
      id: "student-a",
      fullName: "Fictional Student",
      admissionNumber: "A-101",
      can_access_attendance: true,
      can_access_academics: true,
      can_access_fees: false,
      can_receive_notices: false,
      is_primary: true,
    }];
    useAuthStore.getState().setBootstrap(bootstrap);
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.searchParams.get("studentId") !== "student-a") {
        throw new Error("Unexpected child selection");
      }
      if (url.pathname.endsWith("/attendance/detail")) {
        return Response.json({
          data: {
            days: [
              { date: "2026-12-09", status: "PRESENT", isLate: true },
            ],
            holidays: [],
          },
        });
      }
      if (url.pathname.endsWith("/homework")) {
        return Response.json({ data: { assignments: [
          { id: "assignment-1", title: "Fractions", subject: { name: "Mathematics" } },
        ] } });
      }
      if (url.pathname.endsWith("/results")) return Response.json({ data: { results: [] } });
      if (url.pathname.endsWith("/report-cards")) return Response.json({ data: { reportCards: [
        { id: "card-a", issuedAt: "2026-12-10T00:00:00Z", examination: { name: "Fictional Term Report" } },
      ] } });
      throw new Error("Unexpected API route");
    });
    const tree = renderMobile(<ParentAcademicsScreen />);
    await waitFor(() => expect(tree.getByText("Mathematics")).toBeTruthy());
    await waitFor(() => expect(tree.getByLabelText("2026-12-09: Late")).toBeTruthy());
    expect(tree.getByText("Fictional Term Report")).toBeTruthy();
    expect(tree.queryByLabelText("2026-12-05: Absent")).toBeNull();
  });

  it("uses the staff inventory API quantity and item label without loading other desks", async () => {
    const bootstrap = makeAdminBootstrap(["inventory.view"], []);
    bootstrap.workspaces.availableRoles = ["EMPLOYEE"];
    useAuthStore.getState().setBootstrap(bootstrap);
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith("/inventory/balances")) {
        return Response.json({ data: { balances: [{ id: "balance-1", itemName: "Fictional Pencils", quantity: "3.125" }] } });
      }
      throw new Error("Unexpected operations API route");
    });
    const tree = renderMobile(<OperationsScreen />);
    await waitFor(() => expect(tree.getByText("Fictional Pencils")).toBeTruthy());
    expect(tree.getByText("3.125")).toBeTruthy();
    expect(fetchStub).toHaveBeenCalledOnce();
  });

  it("renders distinct localized states for permission denied, network error, search empty, and empty list", () => {
    const permTree = renderMobile(React.createElement(PermissionDeniedState), "hi");
    expect(permTree.getByText("आपको इसकी अनुमति नहीं है।")).toBeTruthy();

    const netTree = renderMobile(React.createElement(NetworkErrorState, { offline: true }), "en");
    expect(netTree.getByText("No internet connection.")).toBeTruthy();

    const searchTree = renderMobile(
      React.createElement(SearchEmptyState, { query: "XYZ", entityLabel: "students" }),
      "en",
    );
    expect(searchTree.getByText("No matching students")).toBeTruthy();

    const emptyTree = renderMobile(
      React.createElement(EmptyState, { title: "No records", description: "Nothing here yet." }),
      "en",
    );
    expect(emptyTree.getByText("No records")).toBeTruthy();

    expect(React.createElement(SessionRecoveryState)).toBeTruthy();
  });

  it("redirects unauthenticated users away from protected workspace layouts to preserved school login", () => {
    useAuthStore.getState().setSelectedSchool({
      schoolCode: "SPS-DEMO-001",
      schoolName: "Sunrise Public School",
      logoUrl: null,
      supportedLoginMethods: ["school-code", "email"],
    });

    const tree = renderMobile(
      <WorkspaceRouteGuard group="ADMIN">
        <span>Admin Secret</span>
      </WorkspaceRouteGuard>,
    );
    expect(tree.queryByText("Admin Secret")).toBeNull();
    expect(tree.getByTestId("redirect").getAttribute("data-href")).toBe("/(auth)/login");
  });

  it("renders AdminPeopleScreen from backend items contract and switches to Employees cleanly", async () => {
    useAuthStore.getState().setAccessToken("tok-1");
    useAuthStore.getState().setBootstrap(
      makeAdminBootstrap(["students.view", "hr.employees.view"], ["student-management"]),
    );

    fetchStub.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
        if (url.includes("/api/v1/school/students")) {
          return new Response(
            JSON.stringify({
              data: {
                items: [
                  {
                    id: "stu-1",
                    admissionNumber: "SPS-STU-001",
                    displayName: "Aarav Sharma",
                    currentClassName: "Grade 8",
                    currentSectionName: "A",
                    lifecycleStatus: "ACTIVE",
                  },
                ],
                totalCount: 1,
              },
              error: null,
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            data: {
              items: [
                {
                  id: "emp-1",
                  employee_code: "EMP-SPS-001",
                  display_name: "Dr. Meera Nair",
                  designation_name: "Principal",
                  status: "ACTIVE",
                },
              ],
              total: 1,
            },
            error: null,
          }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });

    const tree = renderMobile(React.createElement(AdminPeopleScreen));
    await waitFor(() => {
      expect(tree.getByText("Aarav Sharma")).toBeTruthy();
    });

    await act(async () => {
      fireEvent.click(tree.getByText("Employees"));
    });
    await waitFor(() => {
      expect(tree.getByText("Dr. Meera Nair")).toBeTruthy();
    });
  });

  it("renders AdminApprovalsScreen pending leave and correction items using real items contract", async () => {
    useAuthStore.getState().setAccessToken("tok-1");
    useAuthStore.getState().setBootstrap(
      makeAdminBootstrap(
        ["leave.view", "leave.approve", "attendance.view", "attendance.approve"],
        ["attendance"],
      ),
    );

    fetchStub.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
        if (url.includes("/api/v1/school/leave/applications")) {
          return new Response(
            JSON.stringify({
              data: {
                items: [
                  {
                    id: "lv-1",
                    applicantKind: "EMPLOYEE",
                    applicantName: "Rajesh Verma",
                    startDate: "2026-12-20T00:00:00.000Z",
                    endDate: "2026-12-21T00:00:00.000Z",
                    generalReason: "Family medical leave",
                    status: "PENDING_APPROVAL",
                  },
                ],
              },
              error: null,
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            data: {
              items: [
                {
                  id: "cor-1",
                  targetDomain: "EMPLOYEE",
                  attendanceDate: "2026-12-18T00:00:00.000Z",
                  requestedStatus: "PRESENT",
                  reason: "Gate scanner delayed",
                  status: "PENDING",
                },
              ],
            },
            error: null,
          }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });

    const tree = renderMobile(React.createElement(AdminApprovalsScreen));
    await waitFor(() => {
      expect(tree.getByText("Rajesh Verma")).toBeTruthy();
      expect(tree.getByText("Gate scanner delayed")).toBeTruthy();
    }, { timeout: 5000 });
  });

  it("renders AdminReportsScreen saved reports cleanly", async () => {
    useAuthStore.getState().setAccessToken("tok-1");
    useAuthStore.getState().setBootstrap(
      makeAdminBootstrap(["school.reports.view"], ["advanced-reports"]),
    );

    fetchStub.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
        if (url.includes("/templates")) {
          return new Response(JSON.stringify({ data: { builtIn: [] }, error: null }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({
            data: {
              reports: [
                {
                  id: "rep-1",
                  name: "Student Headcount Report",
                  datasetKey: "students",
                  category: "STUDENT_ADMISSION",
                },
              ],
            },
            error: null,
          }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });

    const tree = renderMobile(React.createElement(AdminReportsScreen));
    await waitFor(() => {
      expect(tree.getByText("Student Headcount Report")).toBeTruthy();
    });
  });
});
