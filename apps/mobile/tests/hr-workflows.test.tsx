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
    throw new Error(`Unmocked fetch in HR test: ${String(input)}`);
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
import { useAuthStore } from "@/stores/auth.store";
import { AppThemeProvider } from "@/theme/ThemeProvider";
import HrTabsLayout from "../app/(hr)/_layout";
import HrHomeScreen from "../app/(hr)/index";
import HrEmployeesScreen from "../app/(hr)/employees";
import HrAttendanceScreen from "../app/(hr)/attendance";
import HrApprovalsScreen from "../app/(hr)/approvals";
import HrMoreScreen from "../app/(hr)/more";
import HrDepartmentsScreen from "../app/(hr)/departments";
import HrOrgChartScreen from "../app/(hr)/org-chart";
import HrLifecycleScreen from "../app/(hr)/lifecycle";
import HrDocumentIssueScreen from "../app/(hr)/document-issue";
import HrShiftsScreen from "../app/(hr)/shifts";
import HrAssetsScreen from "../app/(hr)/assets";
import HrReportsScreen from "../app/(hr)/reports";

function makeHrBootstrap(): MobileBootstrapPayload {
  return {
    user: {
      id: "hr-user-1",
      fullName: "Neha HR",
      email: "hr@sunrise-demo.local",
      initials: "NH",
      twoFactorVerified: false,
      requiresTwoFactor: false,
      sessionId: "sess-hr-1",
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
      accentColorHex: "#4F46E5",
      darkAccentColorHex: "#818CF8",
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
      availableRoles: ["ADMIN", "EMPLOYEE"],
      roleKeys: ["HR_MANAGER"],
      roleNames: ["HR Manager"],
      operationalRoles: {
        librarian: false,
        transport: false,
        hostel: false,
        inventory: false,
      },
      identities: {
        student: null,
        employee: { id: "emp-hr-1", employeeCode: "EMP-301", isTeacher: false, isClassTeacher: false },
        children: [],
      },
    },
    capabilities: {
      permissions: ["hr.view", "hr.reports.view", "employees.view", "hr.onboarding.manage", "hr.recruitment.view"],
      enabledFeatures: ["hrms", "attendance", "leave", "payroll"],
      mobilePolicy: {
        offlineDraftsEnabled: true,
        biometricLockAllowed: true,
      },
    },
    platformPermissions: [],
    branding: {},
    appVersionPolicy: { minSupportedVersion: "1.0.0", recommendedVersion: "2.0.0", forceUpdate: false },
    featureFlags: {},
  } as unknown as MobileBootstrapPayload;
}

const mountedRoots: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

function renderHr(node: React.ReactElement, language: "en" | "hi" = "en") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      <QueryClientProvider client={qc}>
        <AppThemeProvider>
          <AppLocalizationProvider userLanguage={language}>{node}</AppLocalizationProvider>
        </AppThemeProvider>
      </QueryClientProvider>,
    );
  });
  mountedRoots.push({ root, container });
  return { ...getQueriesForElement(container), container };
}

beforeEach(() => {
  fetchStub.mockReset();
  useAuthStore.getState().resetAll();
  useAuthStore.getState().setAccessToken("tok-hr");
  useAuthStore.getState().setBootstrap(makeHrBootstrap());
  useAuthStore.getState().setActiveRole("ADMIN");
});

afterEach(() => {
  while (mountedRoots.length > 0) {
    const item = mountedRoots.pop()!;
    act(() => item.root.unmount());
    item.container.remove();
  }
});

describe("HR mobile workspace screens (Phase 1)", () => {
  it("renders exactly five bottom tabs and hides workflow sub-routes", () => {
    const tree = renderHr(<HrTabsLayout />);
    const visible = Array.from(tree.container.querySelectorAll("[data-tab-hidden='false']"));
    const hidden = Array.from(tree.container.querySelectorAll("[data-tab-hidden='true']"));

    expect(visible.map((el) => el.getAttribute("data-tab-title"))).toEqual([
      "Home",
      "Employees",
      "Attendance",
      "Approvals",
      "More",
    ]);
    expect(hidden.map((el) => el.getAttribute("data-tab-name"))).toEqual([
      "add-employee",
      "departments",
      "shifts",
      "leave",
      "assets",
      "documents",
      "reports",
      "org-chart",
      "lifecycle",
      "document-issue",
    ]);
  });

  it("renders HR bottom tabs cleanly in Hindi", () => {
    const tree = renderHr(<HrTabsLayout />, "hi");
    const visible = Array.from(tree.container.querySelectorAll("[data-tab-hidden='false']"));
    expect(visible.map((el) => el.getAttribute("data-tab-title"))).toEqual([
      "होम",
      "कर्मचारी",
      "उपस्थिति",
      "स्वीकृतियाँ",
      "अधिक",
    ]);
  });

  it("blocks Student session from entering /(hr) layout", () => {
    const studentBoot = makeHrBootstrap();
    studentBoot.workspaces.availableRoles = ["STUDENT"];
    studentBoot.workspaces.roleKeys = ["STUDENT"];
    (studentBoot as unknown as { capabilities: { permissions: string[] } }).capabilities.permissions = [];
    useAuthStore.getState().setBootstrap(studentBoot);
    useAuthStore.getState().setActiveRole("STUDENT");

    const tree = renderHr(<HrTabsLayout />);
    expect(tree.container.querySelector("[data-tab-name='index']")).toBeNull();
    expect(tree.container.querySelector("[data-href]")).not.toBeNull();
  });

  it("renders HR Home dashboard with real workforce KPIs and department bars", async () => {
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/hr/reports")) {
        return Response.json({
          data: {
            capacity: { activeEmployees: 42 },
            byDepartment: [{ label: "Academics", count: 28 }],
            byCategory: [],
            byBranch: [],
            byEmploymentType: [],
            byStatus: [{ label: "ACTIVE", count: 42 }],
            expiringContracts: [{ id: "c1" }],
            pendingDocumentVerifications: 3,
            pendingOnboardings: 2,
          },
        });
      }
      if (url.pathname.includes("/attendance/dashboard")) {
        return Response.json({
          data: {
            targetDate: "2026-12-21",
            staffAttendance: { presentCount: 36, leaveCount: 4 },
            pendingLeaves: 5,
            pendingCorrections: 1,
          },
        });
      }
      throw new Error(`Unexpected fetch: ${url.pathname}`);
    });

    const tree = renderHr(<HrHomeScreen />);
    await waitFor(() => expect(tree.getByText("42")).toBeTruthy());
    expect(tree.getByText("36")).toBeTruthy();
    expect(tree.getByText("6")).toBeTruthy();
    expect(tree.getByText("Academics")).toBeTruthy();
  });

  it("renders Employee Directory with live API data", async () => {
    fetchStub.mockImplementation(async () =>
      Response.json({
        data: {
          total: 1,
          page: 0,
          pageSize: 40,
          items: [
            {
              id: "emp-1",
              employee_code: "EMP-001",
              display_name: "Meera Nair",
              designation_name: "Senior Teacher",
              department_name: "Science",
              status: "ACTIVE",
            },
          ],
        },
      }),
    );

    const tree = renderHr(<HrEmployeesScreen />);
    await waitFor(() => expect(tree.getByText("Meera Nair")).toBeTruthy());
    expect(tree.getByText(/EMP-001/)).toBeTruthy();
  });

  it("requires an authorized target branch and sends it for branch transfers", async () => {
    const bootstrap = makeHrBootstrap();
    bootstrap.branch.authorizedBranches = [
      { id: "br-1", name: "Main Campus", code: "MAIN" },
      { id: "br-2", name: "East Campus", code: "EAST" },
    ];
    useAuthStore.getState().setBootstrap(bootstrap);

    fetchStub.mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/transfer")) {
        const payload = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return Response.json({ data: { transferId: "tr-1", ...payload } });
      }
      return Response.json({ data: {} });
    });

    const tree = renderHr(<HrLifecycleScreen />);
    await act(async () => {
      fireEvent.click(tree.getByText("BRANCH TRANSFER"));
    });
    await waitFor(() => expect(tree.getByText("Target Branch")).toBeTruthy());

    fireEvent.change(tree.getByPlaceholderText("Paste UUID or open from Staff Profile"), {
      target: { value: "11111111-1111-4111-8111-111111111111" },
    });
    fireEvent.change(tree.getByPlaceholderText("Detailed HR reason for audit history"), {
      target: { value: "Approved branch reassignment" },
    });
    fireEvent.click(tree.getByText("Submit Transfer"));
    expect(await tree.findByText("Select a target branch.")).toBeTruthy();

    await act(async () => {
      fireEvent.click(tree.getByText("East Campus"));
    });
    await act(async () => {
      fireEvent.click(tree.getByText("Submit Transfer"));
    });
    await waitFor(() => {
      const call = fetchStub.mock.calls.find(([input]) =>
        String(input).includes("/employees/11111111-1111-4111-8111-111111111111/transfer"),
      );
      expect(call).toBeTruthy();
      expect(JSON.parse(String(call?.[1]?.body)).toBranchId).toBe("br-2");
    });
  });

  it("renders paged Staff Attendance totals and school-local check-in/out times", async () => {
    fetchStub.mockImplementation(async () =>
      Response.json({
        data: {
          attendanceDate: "2026-12-21",
          page: 0,
          pageSize: 50,
          totalEmployees: 110,
          summary: {
            presentCount: 36,
            lateCount: 2,
            absentCount: 3,
            leaveCount: 4,
            notMarkedCount: 67,
            incompleteCheckoutCount: 2,
          },
          incompleteCheckoutCount: 2,
          rows: [
            {
              employeeId: "emp-1",
              employeeCode: "EMP-001",
              displayName: "Vikram Rao",
              status: "PRESENT",
              lateMinutes: 12,
              firstCheckInAt: "2026-12-25T03:12:00.000Z",
              lastCheckOutAt: "2026-12-25T11:30:00.000Z",
              workedMinutes: 480,
            },
          ],
        },
      }),
    );

    const tree = renderHr(<HrAttendanceScreen />);
    await waitFor(() => expect(tree.getByText("Vikram Rao")).toBeTruthy());
    expect(tree.getByText("110")).toBeTruthy();
    expect(tree.getByText("2")).toBeTruthy();
    expect(tree.getByText("Page 1 of 3")).toBeTruthy();
    expect(tree.getByText(/08:42/)).toBeTruthy();
    expect(tree.getByText(/17:00/)).toBeTruthy();
    expect(tree.getByText(/480m worked/)).toBeTruthy();
  });

  it("renders Approval Center with Leave Requests & Attendance Corrections switch", async () => {
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/leave/applications")) {
        return Response.json({
          data: {
            items: [
              {
                id: "lv-1",
                status: "PENDING",
                startDate: "2026-12-22",
                endDate: "2026-12-23",
                totalDaysHundredths: 200,
                employee: { id: "e1", displayName: "Asha Singh" },
                leaveType: { id: "lt1", code: "CL", name: "Casual Leave" },
              },
            ],
          },
        });
      }
      return Response.json({ data: { items: [] } });
    });

    const tree = renderHr(<HrApprovalsScreen />);
    await waitFor(() => expect(tree.getByText("Asha Singh")).toBeTruthy());
    expect(tree.getByText("Approve")).toBeTruthy();
    expect(tree.getByText("Reject")).toBeTruthy();
    fireEvent.click(tree.getByText("Attendance Corrections"));
    await waitFor(() => expect(tree.getByText("No attendance corrections found")).toBeTruthy());
  });

  it("separates HR Operations from personal Employee Services on More screen", () => {
    const tree = renderHr(<HrMoreScreen />);
    expect(tree.getByText("Departments & Designations")).toBeTruthy();
    expect(tree.getByText("Shift Management")).toBeTruthy();
    expect(tree.getByText("Documents & ID Cards")).toBeTruthy();
    expect(tree.getByText("My Payslips")).toBeTruthy();
    expect(
      tree.getByText("Personal employee records remain separate from HR administration."),
    ).toBeTruthy();
  });

  it("switches cleanly between Departments and Designations", async () => {
    fetchStub.mockImplementation(async () =>
      Response.json({
        data: {
          categories: [],
          departments: [{ id: "d1", code: "SCI", name: "Science", employee_count: 8 }],
          designations: [{ id: "g1", code: "PGT", name: "Senior Teacher", is_teaching_role: true, employee_count: 6 }],
        },
      }),
    );

    const tree = renderHr(<HrDepartmentsScreen />);
    await waitFor(() => expect(tree.getByText("Science")).toBeTruthy());
    fireEvent.click(tree.getByText("Designations"));
    await waitFor(() => expect(tree.getByText("Senior Teacher")).toBeTruthy());
  });

  it("renders Org Chart, Lifecycle (schema-aligned enums), Document Issue, Shifts, Assets, and Reports", async () => {
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/organization-chart")) {
        return Response.json({
          data: {
            nodes: [{ id: "e1", employee_code: "EMP-01", display_name: "Dr. Kavita", designation_name: "Principal", direct_reports_count: 5 }],
          },
        });
      }
      if (url.pathname.includes("/hr/metadata")) {
        return Response.json({ data: { categories: [], departments: [], designations: [] } });
      }
      if (url.pathname.includes("/attendance/shifts")) {
        return Response.json({
          data: {
            shifts: [{ id: "sh-1", name: "Morning Shift", startTime: "08:00", endTime: "15:00", graceMinutes: 10, isDefault: true }],
          },
        });
      }
      if (url.pathname.includes("/assets")) {
        return Response.json({
          data: {
            assets: [{ id: "a1", assetCode: "LAP-01", name: "Staff Laptop", category: "IT", status: "ASSIGNED" }],
          },
        });
      }
      if (url.pathname.includes("/hr/reports")) {
        return Response.json({
          data: {
            byDepartment: [{ label: "Library", count: 2 }],
            byCategory: [],
            byBranch: [],
            byEmploymentType: [],
            byStatus: [],
            expiringContracts: [],
            pendingDocumentVerifications: 0,
            pendingOnboardings: 0,
          },
        });
      }
      return Response.json({ data: {} });
    });

    const orgTree = renderHr(<HrOrgChartScreen />);
    await waitFor(() => expect(orgTree.getByText("Dr. Kavita")).toBeTruthy());

    const lifeTree = renderHr(<HrLifecycleScreen />);
    await act(async () => {
      fireEvent.click(lifeTree.getByRole("tab", { name: "Separation" }));
    });
    await waitFor(() => expect(lifeTree.getByText("CONTRACT ENDED")).toBeTruthy());

    const docTree = renderHr(<HrDocumentIssueScreen />);
    await act(async () => {
      fireEvent.click(docTree.getByRole("tab", { name: "Certificates" }));
    });
    await waitFor(() => expect(docTree.getByText("APPOINTMENT LETTER")).toBeTruthy());
    expect(docTree.getByText("SALARY REVISION LETTER")).toBeTruthy();

    const shiftTree = renderHr(<HrShiftsScreen />);
    await waitFor(() => expect(shiftTree.getByText("Morning Shift")).toBeTruthy());
    expect(shiftTree.getByText("Assign Shift")).toBeTruthy();

    const assetTree = renderHr(<HrAssetsScreen />);
    await waitFor(() => expect(assetTree.getByText("Staff Laptop")).toBeTruthy());

    const repTree = renderHr(<HrReportsScreen />);
    await waitFor(() => expect(repTree.getByText("Library")).toBeTruthy());
  });
});
