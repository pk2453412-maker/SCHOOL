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
    throw new Error(`Unmocked fetch in parent test: ${String(input)}`);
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

const routerPush = vi.fn();
const routerReplace = vi.fn();
vi.mock("expo-router", () => ({
  Tabs: Object.assign(
    ({ children }: { children?: React.ReactNode }) => React.createElement("div", null, children),
    {
      Screen: ({ name, options }: { name: string; options?: { title?: string; href?: string | null } }) =>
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
    push: routerPush,
    replace: routerReplace,
    back: vi.fn(),
    canGoBack: () => true,
  }),
}));

vi.mock("expo-web-browser", () => ({
  openBrowserAsync: vi.fn(async () => ({ type: "dismiss" })),
}));

import { AppLocalizationProvider } from "@/localization/i18n";
import { clearParentChildQueryCache } from "@/features/workspace/parent-child-query-cache";
import { useSwitchParentChild } from "@/features/parent/parent-queries";
import { useAuthStore } from "@/stores/auth.store";
import { AppThemeProvider } from "@/theme/ThemeProvider";
import ParentHomeScreen from "../app/(parent)/index";
import ParentFeesScreen from "../app/(parent)/fees";
import ParentTabsLayout from "../app/(parent)/_layout";

function makeParentBootstrap(childrenCount: 1 | 2): MobileBootstrapPayload {
  const children: MobileBootstrapPayload["workspaces"]["identities"]["children"] = [
    {
      id: "child-1",
      fullName: "Aarav Sharma",
      admissionNumber: "SPS-101",
      className: "Grade 5",
      sectionName: "A",
      can_access_academics: true,
      can_access_attendance: true,
      can_access_fees: true,
      can_access_documents: true,
      can_receive_notices: true,
      is_primary: true,
    },
  ];
  if (childrenCount === 2) {
    children.push({
      id: "child-2",
      fullName: "Anaya Sharma",
      admissionNumber: "SPS-102",
      className: "Grade 2",
      sectionName: "B",
      can_access_academics: true,
      can_access_attendance: true,
      can_access_fees: false,
      can_access_documents: true,
      can_receive_notices: true,
      is_primary: false,
    });
  }
  return {
    user: {
      id: "parent-user-1",
      fullName: "Rohan Sharma",
      email: "parent@sunrise-demo.local",
      initials: "RS",
      twoFactorVerified: false,
      requiresTwoFactor: false,
      sessionId: "sess-parent-1",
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
      availableRoles: ["PARENT"],
      operationalRoles: { librarian: false, transport: false, hostel: false, inventory: false },
      identities: {
        student: null,
        employee: null,
        children,
      },
    },
    enabledFeatures: ["attendance", "fees", "lms", "examinations"],
    permissions: [],
    effectiveSchoolPermissions: [],
    platformPermissions: [],
    branding: {},
    appVersionPolicy: { minSupportedVersion: "1.0.0", recommendedVersion: "2.0.0", forceUpdate: false },
    featureFlags: {},
  } as unknown as MobileBootstrapPayload;
}

function ParentChildSwitchControl() {
  const switchChild = useSwitchParentChild();
  return React.createElement(
    "button",
    { type: "button", onClick: () => void switchChild("child-2") },
    "Switch to child 2",
  );
}

const mountedRoots: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

function renderParent(node: React.ReactElement, language: "en" | "hi" = "en") {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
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
  return { ...getQueriesForElement(container), container, qc };
}

beforeEach(() => {
  fetchStub.mockReset();
  routerPush.mockReset();
  routerReplace.mockReset();
  useAuthStore.getState().resetAll();
});

afterEach(() => {
  while (mountedRoots.length > 0) {
    const item = mountedRoots.pop()!;
    act(() => item.root.unmount());
    item.container.remove();
  }
});

describe("Parent mobile workspace (Phase 5)", () => {
  it("renders exactly five bottom tabs: Home, Academics, Fees, Updates, More", () => {
    useAuthStore.getState().setAccessToken("tok-parent");
    useAuthStore.getState().setBootstrap(makeParentBootstrap(1));
    const tree = renderParent(<ParentTabsLayout />);
    const visible = Array.from(tree.container.querySelectorAll("[data-tab-hidden='false']"));
    expect(visible.map((el) => el.getAttribute("data-tab-title"))).toEqual([
      "Home",
      "Academics",
      "Fees",
      "Updates",
      "More",
    ]);
  });

  it("loads Parent Home dashboard with authoritative backend data", async () => {
    useAuthStore.getState().setAccessToken("tok-parent");
    useAuthStore.getState().setBootstrap(makeParentBootstrap(2));
    useAuthStore.getState().setSelectedChildId("child-1");

    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/mobile/dashboards/parent")) {
        expect(url.searchParams.get("studentId")).toBe("child-1");
        return Response.json({
          data: {
            children: [],
            selectedChild: null,
            todayAttendance: {
              status: "PRESENT",
              remarks: null,
              isLate: false,
              overallPercentage: 92.5,
              monthPercentage: 95.0,
            },
            todayTimetable: [
              {
                id: "slot-1",
                periodOrder: 1,
                periodLabel: "Period 1",
                isBreak: false,
                startTime: "08:30",
                endTime: "09:15",
                startMinute: 510,
                endMinute: 555,
                subjectId: "sub-math",
                subjectName: "Mathematics",
                subjectCode: "MATH",
                teacherName: "Priya Mehta",
                roomName: "101",
                isCancelled: false,
                overrideReason: null,
                isCurrentPeriod: true,
              },
            ],
            upcomingExam: { id: "ex-1", name: "Unit Test II", startDate: "2026-12-28" },
            homeworkCount: 2,
            homework: [
              { id: "hw-1", title: "Fractions Sheet", dueAt: "2026-12-21T23:59:00Z", subject: { name: "Mathematics" } },
            ],
            resultsCount: 1,
            latestResults: [],
            feeSummary: {
              currency: "INR",
              totals: { totalOutstandingMinor: "450000", totalOverdueMinor: "150000" },
            },
            meetings: null,
            announcements: [],
            notices: [{ id: "n-1", title: "Winter Break Notice", summary: "Closed Jan 1", category: "GENERAL", priority: "NORMAL", createdAt: "2026-12-19T00:00:00Z" }],
            upcomingEvents: [],
            recentFeedback: [{ id: "fb-1", assignmentId: "hw-1", assignmentTitle: "Decimals", subjectName: "Mathematics", feedbackText: "Well structured work.", createdAt: "2026-12-18T00:00:00Z" }],
          },
        });
      }
      throw new Error(`Unexpected URL: ${url.pathname}`);
    });

    const tree = renderParent(<ParentHomeScreen />);
    await waitFor(() => expect(tree.getByText("Mathematics")).toBeTruthy());
    expect(tree.getByText("Fractions Sheet")).toBeTruthy();
    expect(tree.getByText("Unit Test II")).toBeTruthy();
    expect(tree.getByText("Winter Break Notice")).toBeTruthy();
    expect(tree.getByText("Well structured work.")).toBeTruthy();
  });

  it("shows a warning when the dashboard contains partial data", async () => {
    useAuthStore.getState().setAccessToken("tok-parent");
    useAuthStore.getState().setBootstrap(makeParentBootstrap(1));
    useAuthStore.getState().setSelectedChildId("child-1");

    fetchStub.mockImplementation(async () =>
      Response.json({
        data: {
          children: [],
          selectedChild: null,
          unavailableSections: ["fees"],
          todayAttendance: null,
          todayTimetable: [],
          upcomingExam: null,
          homeworkCount: 0,
          homework: [],
          resultsCount: 0,
          latestResults: [],
          feeSummary: null,
          meetings: null,
          announcements: [],
          notices: [],
          upcomingEvents: [],
          recentFeedback: [],
        },
      }),
    );

    const tree = renderParent(<ParentHomeScreen />);
    await waitFor(() =>
      expect(
        tree.getByText("Some dashboard information is temporarily unavailable."),
      ).toBeTruthy(),
    );
    expect(tree.getByText("Pull to refresh after reconnecting.")).toBeTruthy();
  });

  it("blocks fee data access for child without can_access_fees permission", async () => {
    useAuthStore.getState().setAccessToken("tok-parent");
    useAuthStore.getState().setBootstrap(makeParentBootstrap(2));
    useAuthStore.getState().setSelectedChildId("child-2");

    const tree = renderParent(<ParentFeesScreen />);
    expect(tree.getByText("Guardian financial access is disabled for this child.")).toBeTruthy();
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it("purges previous child cache entries when switching children", async () => {
    const qc = new QueryClient();
    qc.setQueryData(["parent-dashboard", "school-sps", "parent-user-1", "child-1", 1], { secret: "child-1" });
    qc.setQueryData(["parent-fee-ledger", "child-1", 1], { amount: 450000 });
    qc.setQueryData(["parent-fee-ledger", "child-2", 1], { amount: 200000 });

    await clearParentChildQueryCache(qc, "child-1");

    expect(qc.getQueryData(["parent-dashboard", "school-sps", "parent-user-1", "child-1", 1])).toBeUndefined();
    expect(qc.getQueryData(["parent-fee-ledger", "child-1", 1])).toBeUndefined();
    expect(qc.getQueryData(["parent-fee-ledger", "child-2", 1])).toEqual({ amount: 200000 });
  });

  it("keeps the newly selected child's in-flight request alive", async () => {
    useAuthStore.getState().setAccessToken("tok-parent");
    useAuthStore.getState().setBootstrap(makeParentBootstrap(2));
    useAuthStore.getState().setSelectedChildId("child-1");

    const tree = renderParent(<ParentChildSwitchControl />);
    let resolveRequest!: (value: { childId: string }) => void;
    let newChildRequestAborted = false;
    const request = tree.qc
      .fetchQuery({
        queryKey: ["parent-dashboard", "school-sps", "parent-user-1", "child-2", 1],
        queryFn: ({ signal }) =>
          new Promise<{ childId: string }>((resolve, reject) => {
            resolveRequest = resolve;
            signal.addEventListener(
              "abort",
              () => {
                newChildRequestAborted = true;
                reject(new Error("Child request was cancelled"));
              },
              { once: true },
            );
          }),
      })
      .catch(() => undefined);

    act(() => fireEvent.click(tree.getByText("Switch to child 2")));
    await waitFor(() => expect(useAuthStore.getState().selectedChildId).toBe("child-2"));
    expect(tree.qc.getQueryState(["parent-dashboard", "school-sps", "parent-user-1", "child-2", 1])?.fetchStatus).toBe(
      "fetching",
    );
    expect(newChildRequestAborted).toBe(false);

    resolveRequest({ childId: "child-2" });
    await request;
  });

  it("renders Hindi labels cleanly in Parent workspace", async () => {
    useAuthStore.getState().setAccessToken("tok-parent");
    useAuthStore.getState().setBootstrap(makeParentBootstrap(1));
    useAuthStore.getState().setSelectedChildId("child-1");

    fetchStub.mockImplementation(async () =>
      Response.json({
        data: {
          children: [],
          selectedChild: null,
          todayAttendance: { status: "PRESENT", remarks: null, isLate: false, overallPercentage: 90, monthPercentage: 90 },
          todayTimetable: [],
          upcomingExam: null,
          homeworkCount: 0,
          homework: [],
          resultsCount: 0,
          latestResults: [],
          feeSummary: { currency: "INR", totals: { totalOutstandingMinor: "0", totalOverdueMinor: "0" } },
          meetings: null,
          announcements: [],
          notices: [],
          upcomingEvents: [],
          recentFeedback: [],
        },
      }),
    );

    const tree = renderParent(<ParentHomeScreen />, "hi");
    await waitFor(() => expect(tree.getByText("आज की उपस्थिति")).toBeTruthy());
    expect(tree.getByText("लंबित गृहकार्य")).toBeTruthy();
    expect(tree.getByText("बकाया शुल्क")).toBeTruthy();
  });

  it("handles server-side sandbox fee checkout flow navigation safely", async () => {
    useAuthStore.getState().setAccessToken("tok-parent");
    useAuthStore.getState().setBootstrap(makeParentBootstrap(1));
    useAuthStore.getState().setSelectedChildId("child-1");

    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith("/fees/students/child-1/ledger")) {
        return Response.json({
          data: {
            currency: "INR",
            student: { id: "child-1", admissionNumber: "SPS-101", name: "Aarav Sharma", className: "Grade 5", sectionName: "A", branchName: "Main" },
            totals: {
              totalInvoicedMinor: "1000000",
              totalCollectedMinor: "500000",
              availableCreditMinor: "0",
              totalOutstandingMinor: "500000",
              totalOverdueMinor: "0",
            },
            invoices: [
              { id: "inv-1", invoiceNumber: "INV-001", billingPeriodKey: "Q3 Tuition", dueDate: "2026-12-30", paidMinor: "0", outstandingMinor: "500000", status: "ISSUED" },
            ],
            payments: [],
            onlinePaymentProviders: ["RAZORPAY"],
          },
        });
      }
      if (url.pathname.endsWith("/payments/checkout")) {
        return Response.json({
          data: {
            order: {
              id: "ord-sbx-1",
              providerOrderId: "sbx_razorpay_123",
              checkout: { provider: "RAZORPAY", mode: "sandbox", localSandboxSimulation: true, providerOrderId: "sbx_razorpay_123" },
            },
          },
        });
      }
      throw new Error(`Unexpected URL: ${url.pathname}`);
    });

    const tree = renderParent(<ParentFeesScreen />);
    await waitFor(() => expect(tree.getByText("Q3 Tuition")).toBeTruthy());
    act(() => fireEvent.click(tree.getByText("Pay")));
    await waitFor(() => expect(tree.getByText("Review Fee Payment")).toBeTruthy());
    act(() => fireEvent.click(tree.getByText("Proceed to Pay")));
    await waitFor(() =>
      expect(routerPush).toHaveBeenCalledWith(
        expect.objectContaining({
          pathname: "/(parent)/payment-return",
          params: expect.objectContaining({ orderId: "ord-sbx-1", sandbox: "1" }),
        }),
      ),
    );
  });
});
