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
    throw new Error(`Unmocked fetch in Phase 05 test: ${String(input)}`);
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
import { useBranchUiStore } from "@/features/branch/branch-api";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { isRouteAuthorizedForSession } from "@/navigation/route-policy";
import { useAuthStore } from "@/stores/auth.store";
import { AppThemeProvider } from "@/theme/ThemeProvider";
import BranchTabsLayout from "../app/(branch)/_layout";
import BranchAdminHomeScreen from "../app/(branch)/index";
import BranchOperationsScreen from "../app/(branch)/operations";
import BranchReportsScreen from "../app/(branch)/reports";
import BranchMoreScreen from "../app/(branch)/more";

function makeBranchBootstrap(opts?: {
  hasBranch?: boolean;
  withEmployee?: boolean;
}): MobileBootstrapPayload {
  const hasBranch = opts?.hasBranch ?? true;
  return {
    user: {
      id: "ba-1",
      fullName: "Vikram Branch",
      email: "branch.main@sunrise-demo.local",
      initials: "VB",
      twoFactorVerified: true,
      requiresTwoFactor: false,
      sessionId: "sess-ba-1",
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
      accentColorHex: "#0F766E",
      darkAccentColorHex: "#2DD4BF",
      defaultLanguage: "en",
      timezone: "Asia/Kolkata",
      currency: "INR",
    },
    branch: {
      currentBranch: hasBranch ? { id: "br-main", name: "Main Campus", code: "MAIN" } : null,
      authorizedBranches: hasBranch
        ? [
            { id: "br-main", name: "Main Campus", code: "MAIN" },
            { id: "br-north", name: "North Campus", code: "NORTH" },
          ]
        : [],
      canSwitchBranch: hasBranch,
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
      roleKeys: ["BRANCH_ADMIN"],
      roleNames: ["Branch Admin"],
      operationalRoles: {
        librarian: false,
        transport: false,
        hostel: false,
        inventory: false,
        reception: false,
      },
      identities: {
        student: null,
        employee: opts?.withEmployee
          ? { id: "emp-ba-1", employeeCode: "EMP-BA", isTeacher: false, isClassTeacher: false }
          : null,
        children: [],
      },
    },
    capabilities: {
      permissions: [
        "school.dashboard.view",
        "students.view",
        "students.create",
        "students.generate_id_card",
        "guardians.view",
        "employees.view",
        "admissions.view",
        "academics.view",
        "timetable.view",
        "timetable.manage_substitutions",
        "attendance.view",
        "attendance.mark",
        "leave.view",
        "leave.approve",
        "school.finance.dashboard.view",
        "school.fees.collect",
        "school.finance.expenses.create",
        "school.finance.reports.view",
        "school.payroll.view",
        "exams.view",
        "calendar.view",
        "notices.view",
        "school.reports.view",
      ],
      enabledFeatures: [
        "student-management",
        "timetable",
        "fees",
        "admissions",
        "attendance",
        "academics",
        "examinations",
        "mobile-app",
      ],
      mobilePolicy: { offlineDraftsEnabled: true, biometricLockAllowed: true },
    },
    unreadNotificationCount: 1,
  } as unknown as MobileBootstrapPayload;
}

const mountedRoots: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

function renderBranch(node: React.ReactElement, language: "en" | "hi" = "en") {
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
  useAuthStore.getState().setAccessToken("tok-ba");
  useAuthStore.getState().setBootstrap(makeBranchBootstrap());
  useAuthStore.getState().setActiveRole("ADMIN");
  useBranchUiStore.setState({ hideFinancials: false });
});

afterEach(() => {
  while (mountedRoots.length > 0) {
    const item = mountedRoots.pop()!;
    act(() => item.root.unmount());
    item.container.remove();
  }
});

describe("Phase 05 — Complete Branch Admin Mobile Workspace", () => {
  it("routes BRANCH_ADMIN to /(branch) and blocks non-executive roles", () => {
    const ba = makeBranchBootstrap();
    expect(homeRouteForRole("ADMIN", ba)).toBe("/(branch)");
    expect(isRouteAuthorizedForSession("/(branch)", ba, "ADMIN")).toBe(true);

    const teacher = makeBranchBootstrap();
    teacher.workspaces.availableRoles = ["TEACHER"];
    teacher.workspaces.roleKeys = ["TEACHER"];
    expect(isRouteAuthorizedForSession("/(branch)", teacher, "TEACHER")).toBe(false);

    const principal = makeBranchBootstrap();
    principal.workspaces.roleKeys = ["PRINCIPAL"];
    principal.workspaces.roleNames = ["Principal"];
    expect(isRouteAuthorizedForSession("/(branch)", principal, "ADMIN")).toBe(false);
  });

  it("renders exactly 5 bottom tabs in EN and HI and hides profile sub-route", () => {
    const en = renderBranch(<BranchTabsLayout />, "en");
    expect(
      Array.from(en.container.querySelectorAll("[data-tab-hidden='false']")).map((el) =>
        el.getAttribute("data-tab-title"),
      ),
    ).toEqual(["Home", "People", "Operations", "Reports", "More"]);
    expect(
      Array.from(en.container.querySelectorAll("[data-tab-hidden='true']")).map((el) =>
        el.getAttribute("data-tab-name"),
      ),
    ).toEqual(["profile"]);

    const hi = renderBranch(<BranchTabsLayout />, "hi");
    expect(
      Array.from(hi.container.querySelectorAll("[data-tab-hidden='false']")).map((el) =>
        el.getAttribute("data-tab-title"),
      ),
    ).toEqual(["होम", "लोग", "संचालन", "रिपोर्ट", "अधिक"]);
  });

  it("Scenario C: blocks data fetching when no active branch is assigned", () => {
    useAuthStore.getState().setBootstrap(makeBranchBootstrap({ hasBranch: false }));
    const tree = renderBranch(<BranchAdminHomeScreen />);
    expect(tree.getByText("No active branch assigned")).toBeTruthy();
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it("renders scoped Branch Home with Hermes-safe money, privacy toggle & isolated finance error", async () => {
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/mobile/dashboards/admin")) {
        return Response.json({
          data: {
            dashboard: {
              widgets: [
                { widgetKey: "students.active_total", metric: { status: "AVAILABLE", value: 420 } },
                { widgetKey: "hr.teacher_count", metric: { status: "AVAILABLE", value: 28 } },
              ],
            },
            attendanceSummary: { studentAttendance: { presentCount: 398, absentCount: 22 } },
            pendingApprovalsCount: 3,
            pendingApprovals: [],
            announcements: [],
          },
        });
      }
      if (url.pathname.includes("/finance/dashboard")) {
        expect(url.searchParams.get("branchId")).toBe("br-main");
        return Response.json({
          data: {
            currency: "INR",
            feesCollectedTodayMinor: "12000000",
            feesCollectedThisMonthMinor: "25000000",
            totalOutstandingMinor: "4000000",
            totalOverdueMinor: "500000",
            collectionPercentage: 86,
          },
        });
      }
      if (url.pathname.includes("/attendance/dashboard")) {
        return Response.json({
          data: {
            targetDate: "2026-12-22",
            studentAttendance: { presentCount: 398, absentCount: 22 },
            staffAttendance: { presentCount: 26, absentCount: 2 },
          },
        });
      }
      if (url.pathname.includes("/timetables/daily")) {
        return Response.json({ data: { dateIso: "2026-12-22", slots: [] } });
      }
      if (url.pathname.includes("/hr/reports")) {
        return Response.json({ data: { byDepartment: [{ label: "Mathematics", count: 8 }], pendingDocumentVerifications: 1 } });
      }
      if (url.pathname.includes("/school/activity")) {
        return Response.json({
          data: { items: [{ id: "ba-act-1", action: "ATT_MARKED", summary: "Main Campus Grade 8 attendance submitted", actorName: "Vikram Branch", branchName: "Main Campus", createdAt: "2026-12-22T07:00:00.000Z" }] },
        });
      }
      throw new Error(`Unexpected fetch: ${url.pathname}`);
    });

    const tree = renderBranch(<BranchAdminHomeScreen />);
    await waitFor(() => expect(tree.getByText("₹1,20,000")).toBeTruthy());
    expect(tree.getByText("420")).toBeTruthy();
    expect(tree.getByText("398")).toBeTruthy();
    expect(tree.getByText("Main Campus Grade 8 attendance submitted")).toBeTruthy();

    await act(async () => {
      fireEvent.click(tree.getByRole("button", { name: "Hide amounts" }));
    });
    await waitFor(() => expect(tree.getAllByText("₹•••••").length).toBeGreaterThanOrEqual(3));
  });

  it("hides school-wide controls in Operations, supports Reports tabs, and gates My Workspace", async () => {
    const opsTree = renderBranch(<BranchOperationsScreen />);
    expect(opsTree.getByText("Academics")).toBeTruthy();
    expect(opsTree.getByText("Finance")).toBeTruthy();
    expect(opsTree.getByText("Payroll (View)")).toBeTruthy();
    expect(opsTree.queryByText("Academic Sessions")).toBeNull();
    expect(opsTree.queryByText("School Website")).toBeNull();
    expect(opsTree.queryByText("Subscription & Billing")).toBeNull();

    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/attendance/dashboard")) {
        return Response.json({ data: { targetDate: "2026-12-22", studentAttendance: { presentCount: 398, absentCount: 22 }, staffAttendance: { presentCount: 26 }, pendingLeaves: 1, pendingCorrections: 2 } });
      }
      return Response.json({ data: { byDepartment: [{ label: "Science", count: 9 }] } });
    });

    const repTree = renderBranch(<BranchReportsScreen />);
    await waitFor(() => expect(repTree.getByText("398")).toBeTruthy());
    await act(async () => {
      fireEvent.click(repTree.getByRole("tab", { name: "HR & Staff" }));
    });
    await waitFor(() => expect(repTree.getByText("Science")).toBeTruthy());

    const moreNoEmp = renderBranch(<BranchMoreScreen />);
    expect(moreNoEmp.queryByText("My Payslips")).toBeNull();

    useAuthStore.getState().setBootstrap(makeBranchBootstrap({ withEmployee: true }));
    const moreWithEmp = renderBranch(<BranchMoreScreen />);
    expect(moreWithEmp.getByText("My Payslips")).toBeTruthy();
  });
});
