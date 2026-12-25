// @vitest-environment jsdom
import React, { act } from "react";
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { createRequire } from "node:module";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, getQueriesForElement, waitFor } from "@testing-library/dom";
import type { MobileBootstrapPayload } from "@arclivo/api-client";
import { getSchoolDateIso } from "@arclivo/operations/front-office";

const req = createRequire(import.meta.url);
const { createRoot } = req(
  path.resolve(
    __dirname,
    "../../../node_modules/.pnpm/react-dom@19.3.0_react@19.3.0/node_modules/react-dom/client.js",
  ),
) as typeof import("react-dom/client");

const fetchStub = vi.hoisted(() => {
  const fn = vi.fn<typeof fetch>(async (input) => {
    throw new Error(`Unmocked fetch in Phase 24 owner test: ${String(input)}`);
  });
  vi.stubGlobal("fetch", fn);
  return fn;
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

vi.mock("expo-router", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), canGoBack: () => true }),
}));

import { AppLocalizationProvider } from "@/localization/i18n";
import { AppThemeProvider } from "@/design-system";
import { useOwnerUiStore } from "@/features/owner/owner-api";
import { useAuthStore } from "@/stores/auth.store";
import OwnerExecutiveHomeScreen from "../app/(owner)/index";
import OwnerReportsScreen from "../app/(owner)/reports";
import OwnerMoreScreen from "../app/(owner)/more";

const roots: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];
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
  roots.push({ root, container });
  return { ...getQueriesForElement(container), container };
}

function makeOwnerBootstrap(perms: string[]): MobileBootstrapPayload {
  return {
    user: { id: "u-owner", fullName: "Vikram Director", email: "owner@school.test", initials: "VD" },
    school: { id: "school-1", name: "Sunrise Public School", shortName: "Sunrise", code: "SPS-1", slug: "sunrise", status: "ACTIVE", defaultLanguage: "en", timezone: "Asia/Kolkata", currency: "INR" },
    branch: {
      currentBranch: { id: "br-1", name: "Main Campus", code: "MAIN" },
      authorizedBranches: [
        { id: "br-1", name: "Main Campus", code: "MAIN" },
        { id: "br-2", name: "North Campus", code: "NORTH" },
      ],
      canSwitchBranch: true,
      canViewAllBranches: true,
    },
    academicSession: { currentSession: { id: "as-1", name: "2026-27", isCurrent: true }, availableSessions: [{ id: "as-1", name: "2026-27", isCurrent: true }], isHistorical: false, isLocked: false },
    workspaces: {
      schools: [],
      availableRoles: ["ADMIN"],
      activeRole: "ADMIN",
      roleKeys: ["SCHOOL_OWNER"],
      roleNames: ["School Owner"],
      identities: { student: null, employee: null, children: [] },
      operationalRoles: {},
    },
    capabilities: {
      enabledFeatures: ["fees", "advanced-reports", "attendance", "mobile-app"],
      permissions: perms,
      schoolWidePermissions: [],
      mobilePolicy: { biometricLockAllowed: true, offlineDraftsEnabled: false, lowBandwidthDefault: false, pushNotificationsEnabled: true },
    },
  } as unknown as MobileBootstrapPayload;
}

beforeEach(() => {
  fetchStub.mockReset();
  useAuthStore.getState().resetAll();
  useAuthStore.getState().setAccessToken("tok-owner");
  useOwnerUiStore.setState({ hideFinancials: false, reportingPeriod: "THIS_MONTH" });
});

afterEach(() => {
  while (roots.length > 0) {
    const r = roots.pop()!;
    act(() => r.root.unmount());
    r.container.remove();
  }
});

describe("Phase 24 School Owner Executive Periods, Timezone & Permission Isolation", () => {
  it("switches financial metric cleanly between Today, This Month, and Academic Session and renders context bar", async () => {
    useAuthStore.getState().setBootstrap(
      makeOwnerBootstrap(["school.dashboard.view", "school.finance.dashboard.view", "school.reports.view"]),
    );
    fetchStub.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/mobile/dashboards/admin")) {
        return Response.json({ data: { dashboard: { widgets: [] }, pendingApprovalsCount: 2, pendingApprovals: [], announcements: [] } });
      }
      if (url.includes("/finance/dashboard")) {
        return Response.json({
          data: {
            currency: "INR",
            feesCollectedTodayMinor: "12000000",
            feesCollectedThisMonthMinor: "25000000",
            schoolIncomeMinor: "34000000",
            totalOutstandingMinor: "4500000",
            totalOverdueMinor: "1000000",
            collectionPercentage: 88.2,
          },
        });
      }
      if (url.includes("/settings/branches")) {
        return Response.json({ data: { branches: [{ id: "br-1", name: "Main Campus", isActive: true }] } });
      }
      if (url.includes("/hr/reports")) {
        return Response.json({ data: { byDepartment: [], byBranch: [], expiringContracts: [], pendingDocumentVerifications: 0 } });
      }
      if (url.includes("/school/activity")) {
        return Response.json({ data: { items: [] } });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    const view = renderOwner(<OwnerExecutiveHomeScreen />);
    await waitFor(() => expect(view.getByText("₹2,50,000")).toBeTruthy());
    expect(view.getByText("2026-27")).toBeTruthy();
    expect(view.getAllByText("Main Campus").length).toBeGreaterThan(0);

    await act(async () => {
      fireEvent.click(view.getByText("Academic Session"));
    });
    await waitFor(() => {
      expect(view.getByText("Total Income")).toBeTruthy();
      expect(view.getByText("₹3,40,000")).toBeTruthy();
    });

    await act(async () => {
      fireEvent.click(view.getByText("Today"));
    });
    await waitFor(() => {
      expect(view.getByText("Collected Today")).toBeTruthy();
      expect(view.getByText("₹1,20,000")).toBeTruthy();
    });
  });

  it("queries OwnerReportsScreen attendance dashboard using school timezone date", async () => {
    useAuthStore.getState().setBootstrap(makeOwnerBootstrap(["school.reports.view", "attendance.view"]));
    const expectedDate = getSchoolDateIso(new Date(), "Asia/Kolkata");
    fetchStub.mockResolvedValue(
      Response.json({
        data: {
          byDepartment: [],
          byBranch: [],
          studentAttendance: { presentCount: 300 },
          staffAttendance: { presentCount: 40 },
          pendingLeaves: 1,
          pendingCorrections: 2,
        },
      }),
    );

    const view = renderOwner(<OwnerReportsScreen />);
    await act(async () => {
      fireEvent.click(view.getByRole("tab", { name: "Attendance" }));
    });

    await waitFor(() =>
      expect(
        fetchStub.mock.calls.some(([u]) =>
          String(u).includes(`/api/v1/school/attendance/dashboard?date=${expectedDate}`),
        ),
      ).toBe(true),
    );
  });

  it("hides HR, Payroll, Website, Activity, and Billing rows in More when permissions are withheld", () => {
    useAuthStore.getState().setBootstrap(makeOwnerBootstrap(["school.dashboard.view", "students.view"]));
    const restricted = renderOwner(<OwnerMoreScreen />);
    expect(restricted.queryByText("Employees & HR")).toBeNull();
    expect(restricted.queryByText("Payroll")).toBeNull();
    expect(restricted.queryByText("School Website")).toBeNull();
    expect(restricted.queryByText("Activity History")).toBeNull();
    expect(restricted.queryByText("Subscription & Plan")).toBeNull();

    useAuthStore.getState().setBootstrap(
      makeOwnerBootstrap([
        "school.dashboard.view",
        "hr.reports.view",
        "school.payroll.view",
        "school.website.view",
        "school.activity.view",
        "school.billing.view",
      ]),
    );
    const authorized = renderOwner(<OwnerMoreScreen />);
    expect(authorized.getByText("Employees & HR")).toBeTruthy();
    expect(authorized.getByText("Payroll")).toBeTruthy();
    expect(authorized.getByText("School Website")).toBeTruthy();
    expect(authorized.getByText("Activity History")).toBeTruthy();
    expect(authorized.getByText("Subscription & Plan")).toBeTruthy();
  });
});
