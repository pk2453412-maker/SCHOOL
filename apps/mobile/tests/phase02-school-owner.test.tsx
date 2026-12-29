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
    throw new Error(`Unmocked fetch in owner test: ${String(input)}`);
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
import {
  computeSafePctChange,
  formatOwnerMoney,
  useOwnerUiStore,
} from "@/features/owner/owner-api";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { isRouteAuthorizedForSession } from "@/navigation/route-policy";
import { useAuthStore } from "@/stores/auth.store";
import { AppThemeProvider } from "@/theme/ThemeProvider";
import OwnerTabsLayout from "../app/(owner)/_layout";
import OwnerExecutiveHomeScreen from "../app/(owner)/index";
import OwnerBranchesScreen from "../app/(owner)/branches";
import OwnerFinanceScreen from "../app/(owner)/finance";
import OwnerMoreScreen from "../app/(owner)/more";
import OwnerActivityScreen from "../app/(owner)/activity";
import OwnerAlertsScreen from "../app/(owner)/alerts";
import OwnerSubscriptionScreen from "../app/(owner)/subscription";

function makeOwnerBootstrap(withEmployee = false): MobileBootstrapPayload {
  return {
    user: {
      id: "owner-1",
      fullName: "Rajesh Owner",
      email: "owner@sunrise-demo.local",
      initials: "RO",
      twoFactorVerified: true,
      requiresTwoFactor: false,
      sessionId: "sess-o-1",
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
      authorizedBranches: [
        { id: "br-1", name: "Main Campus", code: "MAIN" },
        { id: "br-2", name: "North Campus", code: "NORTH" },
      ],
      canSwitchBranch: true,
      canViewAllBranches: true,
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
      roleKeys: ["SCHOOL_OWNER"],
      roleNames: ["School Owner"],
      operationalRoles: {
        librarian: false,
        transport: false,
        hostel: false,
        inventory: false,
        reception: false,
      },
      identities: {
        student: null,
        employee: withEmployee
          ? { id: "emp-o-1", employeeCode: "EMP-001", isTeacher: false, isClassTeacher: false }
          : null,
        children: [],
      },
    },
    capabilities: {
      permissions: [
        "school.dashboard.view",
        "school.finance.dashboard.view",
        "school.fees.collect",
        "school.finance.expenses.view",
        "school.reports.view",
        "students.view",
        "leave.approve",
        "admissions.view",
        "notices.view",
      ],
      enabledFeatures: ["fees", "advanced-reports", "attendance", "admissions", "mobile-app"],
      mobilePolicy: {
        offlineDraftsEnabled: true,
        biometricLockAllowed: true,
      },
    },
    unreadNotificationCount: 2,
  } as unknown as MobileBootstrapPayload;
}

const mountedRoots: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

function renderOwner(node: React.ReactElement, language: "en" | "hi" = "en") {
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
  useAuthStore.getState().setAccessToken("tok-owner");
  useAuthStore.getState().setBootstrap(makeOwnerBootstrap(false));
  useAuthStore.getState().setActiveRole("ADMIN");
  useOwnerUiStore.setState({ hideFinancials: false, reportingPeriod: "THIS_MONTH" });
});

afterEach(() => {
  while (mountedRoots.length > 0) {
    const item = mountedRoots.pop()!;
    act(() => item.root.unmount());
    item.container.remove();
  }
});

describe("Phase 02 — School Owner Executive Mobile Workspace", () => {
  it("routes SCHOOL_OWNER to /(owner) and blocks Student/Parent/Teacher", () => {
    const owner = makeOwnerBootstrap(false);
    expect(homeRouteForRole("ADMIN", owner)).toBe("/(owner)");
    expect(isRouteAuthorizedForSession("/(owner)", owner, "ADMIN")).toBe(true);

    const student = makeOwnerBootstrap(false);
    student.workspaces.availableRoles = ["STUDENT"];
    student.workspaces.roleKeys = ["STUDENT"];
    expect(isRouteAuthorizedForSession("/(owner)", student, "STUDENT")).toBe(false);
  });

  it("renders exactly 5 bottom tabs in English and Hindi and hides sub-routes", () => {
    const en = renderOwner(<OwnerTabsLayout />, "en");
    expect(
      Array.from(en.container.querySelectorAll("[data-tab-hidden='false']")).map((el) =>
        el.getAttribute("data-tab-title"),
      ),
    ).toEqual(["Home", "Branches", "Finance", "Reports", "More"]);
    expect(
      Array.from(en.container.querySelectorAll("[data-tab-hidden='true']")).map((el) =>
        el.getAttribute("data-tab-name"),
      ),
    ).toEqual(["activity", "subscription", "alerts"]);

    const hi = renderOwner(<OwnerTabsLayout />, "hi");
    expect(
      Array.from(hi.container.querySelectorAll("[data-tab-hidden='false']")).map((el) =>
        el.getAttribute("data-tab-title"),
      ),
    ).toEqual(["होम", "शाखाएँ", "वित्त", "रिपोर्ट", "अधिक"]);
  });

  it("verifies deterministic multi-branch collection math, privacy masking & safe pct change", () => {
    const main = 12_000_000n;
    const north = 8_000_000n;
    const east = 5_000_000n;
    const combined = main + north + east;
    expect(combined).toBe(25_000_000n);
    expect(formatOwnerMoney(combined, "INR", "en", false)).toBe("₹2,50,000");
    expect(formatOwnerMoney(combined, "INR", "en", true)).toBe("₹•••••");
    expect(computeSafePctChange(250000, 0)).toBeNull();
    expect(computeSafePctChange(250000, 200000)).toBe(25);
  });

  it("renders Executive Home KPIs from real widget contracts and supports privacy toggle", async () => {
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/mobile/dashboards/admin")) {
        return Response.json({
          data: {
            dashboard: {
              widgets: [
                { widgetKey: "students.active_total", metric: { status: "AVAILABLE", value: 840 } },
                { widgetKey: "hr.teacher_count", metric: { status: "AVAILABLE", value: 52 } },
                { widgetKey: "admissions.application_count", metric: { status: "AVAILABLE", value: 19 } },
              ],
            },
            attendanceSummary: { studentAttendance: { percentage: { value: 93.4 } } },
            pendingApprovalsCount: 4,
            pendingApprovals: [],
            announcements: [],
          },
        });
      }
      if (url.pathname.includes("/finance/dashboard")) {
        return Response.json({
          data: {
            currency: "INR",
            feesCollectedTodayMinor: "12000000",
            feesCollectedThisMonthMinor: "25000000",
            totalOutstandingMinor: "4500000",
            totalOverdueMinor: "1000000",
            collectionPercentage: 84.7,
          },
        });
      }
      if (url.pathname.includes("/settings/branches")) {
        return Response.json({ data: { branches: [{ id: "br-1", name: "Main Campus", code: "MAIN", isActive: true }] } });
      }
      if (url.pathname.includes("/hr/reports")) {
        return Response.json({ data: { byDepartment: [], byBranch: [], byStatus: [], byEmploymentType: [], expiringContracts: [], pendingDocumentVerifications: 0, pendingOnboardings: 0 } });
      }
      if (url.pathname.includes("/school/activity")) {
        return Response.json({ data: { items: [] } });
      }
      throw new Error(`Unexpected fetch: ${url.pathname}`);
    });

    const tree = renderOwner(<OwnerExecutiveHomeScreen />);
    await waitFor(() => expect(tree.getByText("₹2,50,000")).toBeTruthy());
    expect(tree.getByText("840")).toBeTruthy();
    expect(tree.getByText("52")).toBeTruthy();
    expect(tree.getByText("93%")).toBeTruthy();

    await act(async () => {
      fireEvent.click(tree.getByRole("button", { name: "Hide amounts" }));
    });
    await waitFor(() => expect(tree.getAllByText("₹•••••").length).toBeGreaterThanOrEqual(2));
  });

  it("renders Branches comparison cleanly across 2 selected branches", async () => {
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/settings/branches")) {
        return Response.json({
          data: {
            branches: [
              { id: "br-1", name: "Main Campus", code: "MAIN", isActive: true, city: "Pune" },
              { id: "br-2", name: "North Campus", code: "NORTH", isActive: true, city: "Nashik" },
            ],
          },
        });
      }
      return Response.json({
        data: {
          byDepartment: [],
          byBranch: [
            { label: "Main Campus", count: 35 },
            { label: "North Campus", count: 17 },
          ],
          byStatus: [],
          byEmploymentType: [],
          expiringContracts: [],
          pendingDocumentVerifications: 0,
          pendingOnboardings: 0,
        },
      });
    });

    const tree = renderOwner(<OwnerBranchesScreen />);
    await waitFor(() => expect(tree.getByText("Main Campus")).toBeTruthy());
    const compareButtons = tree.getAllByRole("button", { name: "Compare" });
    await act(async () => {
      fireEvent.click(compareButtons[0]!);
      fireEvent.click(compareButtons[1]!);
    });
    await waitFor(() => expect(tree.getByText("Clear comparison")).toBeTruthy());
  });

  it("renders Finance Statements tab and hides My Workspace when owner has no employee link", async () => {
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/finance/dashboard")) {
        return Response.json({
          data: {
            currency: "INR",
            feesCollectedTodayMinor: "12000000",
            feesCollectedThisMonthMinor: "25000000",
            totalOutstandingMinor: "4500000",
            totalOverdueMinor: "1000000",
            collectionPercentage: 84.7,
          },
        });
      }
      return Response.json({
        data: {
          statements: { totals: { totalIncomeMinor: "30000000", totalExpenseMinor: "8000000", netSurplusMinor: "22000000" } },
          cashAndBank: { cashBalanceMinor: "5000000", bankBalanceMinor: "17000000" },
        },
      });
    });

    const finTree = renderOwner(<OwnerFinanceScreen />);
    await waitFor(() => expect(finTree.getByText("₹2,50,000")).toBeTruthy());
    await act(async () => {
      fireEvent.click(finTree.getByRole("tab", { name: "Statements" }));
    });
    await waitFor(() => expect(finTree.getByText("₹3,00,000")).toBeTruthy());

    const moreNoEmp = renderOwner(<OwnerMoreScreen />);
    expect(moreNoEmp.queryByText("My Payslips")).toBeNull();

    useAuthStore.getState().setBootstrap(makeOwnerBootstrap(true));
    const moreWithEmp = renderOwner(<OwnerMoreScreen />);
    expect(moreWithEmp.getByText("My Payslips")).toBeTruthy();
  });

  it("aligns Activity, Alerts, and Subscription screens to live backend response shapes", async () => {
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/school/activity")) {
        return Response.json({
          data: {
            items: [
              {
                id: "act-1",
                action: "FEE_PAYMENT_RECORDED",
                summary: "Recorded fee payment",
                entityType: "FeePayment",
                actorName: "Anita Accountant",
                branchName: "Main Campus",
                createdAt: "2026-12-22T07:30:00.000Z",
              },
            ],
            total: 1,
            page: 0,
            pageSize: 25,
          },
        });
      }
      if (url.pathname.includes("/analytics/insights")) {
        return Response.json({
          data: {
            insights: [
              {
                id: "ins-1",
                title: "Attendance dip detected",
                explanation: "Class 8B dropped below 85% this week",
                measuredValueText: "82.4%",
                severity: "WARNING",
                status: "NEW",
              },
            ],
          },
        });
      }
      if (url.pathname.includes("/hr/reports")) {
        return Response.json({
          data: {
            byDepartment: [],
            byBranch: [],
            byStatus: [],
            byEmploymentType: [],
            expiringContracts: [],
            pendingDocumentVerifications: 0,
            pendingOnboardings: 0,
          },
        });
      }
      if (url.pathname.includes("/billing/overview")) {
        return Response.json({
          data: {
            subscription: {
              id: "sub-1",
              status: "ACTIVE",
              billingCycle: "ANNUAL",
              currency: "INR",
              agreedPriceMinor: "2400000",
              snapshot: { planName: "School Cloud Pro" },
              currentPeriodEnd: "2027-03-31T00:00:00.000Z",
            },
            invoices: [{ id: "bi-1", status: "PAID" }],
            storage: {
              usedBytes: "9663676416", limitBytes: "10737418240", reservedBytes: "0",
              remainingBytes: "1073741824", percent: 90, warning: "Space is running low.",
              today: "2026-01-01",
              terms: { baseGiB: 5, bonusGiB: 2, bonusUntil: "2027-03-31" },
              paidGiB: 3,
              paidPacks: [{ key: "pack", name: "Extra", quantity: 3, gib: 3, recurring: false,
                expiresAt: "2026-02-01T12:00:00.000Z" }],
              categories: [{ name: "Documents", bytes: "9663676416", count: 43 }],
            },
            usageCounters: [],
            profile: null,
          },
        });
      }
      throw new Error(`Unexpected fetch: ${url.pathname}`);
    });

    const actTree = renderOwner(<OwnerActivityScreen />);
    await waitFor(() => expect(actTree.getByText("Recorded fee payment")).toBeTruthy());

    const alertTree = renderOwner(<OwnerAlertsScreen />);
    await waitFor(() => expect(alertTree.getByText("Attendance dip detected")).toBeTruthy());
    expect(alertTree.getByText("Class 8B dropped below 85% this week · 82.4%")).toBeTruthy();

    const subTree = renderOwner(<OwnerSubscriptionScreen />);
    await waitFor(() => expect(subTree.getByText("School Cloud Pro")).toBeTruthy());
    expect(subTree.getByText("ACTIVE")).toBeTruthy();
    expect(subTree.getByText("2027-03-31")).toBeTruthy();
    expect(subTree.getByText("fees")).toBeTruthy();
    expect(subTree.getByText("School storage")).toBeTruthy();
    expect(subTree.getByText("1 GiB available")).toBeTruthy();
    expect(subTree.getByText("Extra × 3")).toBeTruthy();
    expect(subTree.getByText("Ends 2026-02-01 12:00 UTC")).toBeTruthy();
    expect(subTree.getByText("Documents")).toBeTruthy();
    expect(subTree.getByText("Space is running low.")).toBeTruthy();
  });
});
