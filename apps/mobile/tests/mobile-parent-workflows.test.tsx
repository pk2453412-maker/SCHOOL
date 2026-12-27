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

const params = vi.hoisted(() => ({ value: {} as Record<string, string> }));
const routerPush = vi.fn();
const routerReplace = vi.fn();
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
  useLocalSearchParams: () => params.value,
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
import {
  refreshParentChildQueries,
  clearParentChildQueryCache,
} from "@/features/workspace/parent-child-query-cache";
import { useSwitchParentChild } from "@/features/parent/parent-queries";
import { useAuthStore } from "@/stores/auth.store";
import { NetworkStatusBanner } from "@/components/feedback/states";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import Search from "../app/(parent)/search";
import { AppThemeProvider, useAppTheme } from "@/theme/ThemeProvider";
import Conversation from "../app/(parent)/conversations/[id]";
import Documents from "../app/(parent)/documents";
import Meetings from "../app/(parent)/meetings";
import Messages from "../app/(parent)/messages";
import Library from "../app/(parent)/library";
import Transport from "../app/(parent)/transport-hostel";
import ParentLearningScreen from "../app/(parent)/learning";
import ParentHomeworkScreen from "../app/(parent)/homework";
import ParentHomeScreen from "../app/(parent)/index";
import ParentLeaveScreen from "../app/(parent)/leave";
import ParentPaymentReturnScreen from "../app/(parent)/payment-return";
import ParentAttendanceScreen from "../app/(parent)/attendance";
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
    appVersionPolicy: {
      minSupportedVersion: "1.0.0",
      recommendedVersion: "2.0.0",
      forceUpdate: false,
    },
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

function renderParent(
  node: React.ReactElement,
  language: "en" | "hi" = "en",
  theme: "light" | "dark" = "light",
) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      <QueryClientProvider client={qc}>
        <AppThemeProvider preference={theme}>
          <AppLocalizationProvider userLanguage={language}>{node}</AppLocalizationProvider>
        </AppThemeProvider>
      </QueryClientProvider>,
    );
  });
  mountedRoots.push({ root, container });
  return { ...getQueriesForElement(container), container, qc };
}

beforeEach(() => {
  params.value = {};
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
              {
                id: "hw-1",
                title: "Fractions Sheet",
                dueAt: "2026-12-21T23:59:00Z",
                subject: { name: "Mathematics" },
              },
            ],
            resultsCount: 1,
            latestResults: [],
            feeSummary: {
              currency: "INR",
              totals: { totalOutstandingMinor: "450000", totalOverdueMinor: "150000" },
            },
            meetings: null,
            announcements: [],
            notices: [
              {
                id: "n-1",
                title: "Winter Break Notice",
                summary: "Closed Jan 1",
                category: "GENERAL",
                priority: "NORMAL",
                createdAt: "2026-12-19T00:00:00Z",
              },
            ],
            upcomingEvents: [],
            recentFeedback: [
              {
                id: "fb-1",
                assignmentId: "hw-1",
                assignmentTitle: "Decimals",
                subjectName: "Mathematics",
                feedbackText: "Well structured work.",
                createdAt: "2026-12-18T00:00:00Z",
              },
            ],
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
      expect(tree.getByText("Some dashboard information is temporarily unavailable.")).toBeTruthy(),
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
    qc.setQueryData(["parent-dashboard", "school-sps", "parent-user-1", "child-1", 1], {
      secret: "child-1",
    });
    qc.setQueryData(["parent-fee-ledger", "child-1", 1], { amount: 450000 });
    qc.setQueryData(["parent-fee-ledger", "child-2", 1], { amount: 200000 });

    await clearParentChildQueryCache(qc, "child-1");

    expect(
      qc.getQueryData(["parent-dashboard", "school-sps", "parent-user-1", "child-1", 1]),
    ).toBeUndefined();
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
    expect(
      tree.qc.getQueryState(["parent-dashboard", "school-sps", "parent-user-1", "child-2", 1])
        ?.fetchStatus,
    ).toBe("fetching");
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
          todayAttendance: {
            status: "PRESENT",
            remarks: null,
            isLate: false,
            overallPercentage: 90,
            monthPercentage: 90,
          },
          todayTimetable: [],
          upcomingExam: null,
          homeworkCount: 0,
          homework: [],
          resultsCount: 0,
          latestResults: [],
          feeSummary: {
            currency: "INR",
            totals: { totalOutstandingMinor: "0", totalOverdueMinor: "0" },
          },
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
            student: {
              id: "child-1",
              admissionNumber: "SPS-101",
              name: "Aarav Sharma",
              className: "Grade 5",
              sectionName: "A",
              branchName: "Main",
            },
            totals: {
              totalInvoicedMinor: "1000000",
              totalCollectedMinor: "500000",
              availableCreditMinor: "0",
              totalOutstandingMinor: "500000",
              totalOverdueMinor: "0",
            },
            invoices: [
              {
                id: "inv-1",
                invoiceNumber: "INV-001",
                billingPeriodKey: "Q3 Tuition",
                dueDate: "2026-12-30",
                paidMinor: "0",
                outstandingMinor: "500000",
                status: "ISSUED",
              },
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
              checkout: {
                provider: "RAZORPAY",
                mode: "sandbox",
                localSandboxSimulation: true,
                providerOrderId: "sbx_razorpay_123",
              },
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
    const input = tree.getByDisplayValue("5000.00");
    act(() => {
      fireEvent.change(input, { target: { value: "125.09" } });
    });
    act(() => fireEvent.click(tree.getByText("Proceed to Pay")));
    await waitFor(() =>
      expect(
        fetchStub.mock.calls.some(
          ([url, opts]) =>
            String(url).endsWith("/payments/checkout") &&
            JSON.parse(String(opts?.body)).amountMinor === "12509",
        ),
      ).toBe(true),
    );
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

describe("Parent academics", () => {
  beforeEach(() => {
    useAuthStore.getState().setAccessToken("tok-parent");
    useAuthStore.getState().setBootstrap(makeParentBootstrap(2));
    useAuthStore.getState().setSelectedChildId("child-1");
  });
  it("loads learning resources only for the active child", async () => {
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      expect(url.searchParams.get("studentId")).toBe("child-1");
      if (url.pathname.endsWith("/courses"))
        return Response.json({
          data: {
            courses: [
              {
                id: "one",
                title: "Class notes",
                subject: { id: "math", name: "Math" },
                classroomId: "A",
                branchId: "main",
              },
            ],
          },
        });
      if (url.pathname.endsWith("/lessons"))
        return Response.json({
          data: { lessons: [{ id: "l", title: "Fractions", revisions: [] }] },
        });
      return Response.json({
        data: {
          materials: [
            {
              id: "file",
              title: "Wrong section",
              classroomId: "B",
              branchId: "main",
              subjectId: "math",
            },
          ],
        },
      });
    });
    const view = renderParent(<ParentLearningScreen />);
    const course = await view.findByText("Class notes");
    act(() => {
      fireEvent.click(course);
    });
    await view.findByText("Fractions");
    await view.findByText("No published materials");
    expect(view.queryByText("Wrong section")).toBeNull();
  });
  it("shows returned homework as pending and hides submitted work by default", async () => {
    fetchStub.mockImplementation(async () =>
      Response.json({
        data: {
          assignments: [
            { id: "one", title: "Corrections", submissions: [{ status: "RETURNED" }] },
            { id: "two", title: "Finished", submissions: [{ status: "SUBMITTED" }] },
          ],
        },
      }),
    );
    const view = renderParent(<ParentHomeworkScreen />);
    await view.findByText("Corrections");
    expect(view.queryByText("Finished")).toBeNull();
  });
});
describe("Guardian services", () => {
  beforeEach(() => {
    useAuthStore.getState().setAccessToken("tok-parent");
    useAuthStore.getState().setBootstrap(makeParentBootstrap(1));
    useAuthStore.getState().setSelectedChildId("child-1");
  });
  it("sends the leave API generalReason field and reads the leave type from history", async () => {
    fetchStub.mockImplementation(async (_input, init) =>
      Response.json({
        data:
          init?.method === "POST"
            ? { ok: true }
            : {
                leaveTypes: [{ id: "medical", name: "Medical", allowHalfDay: true }],
                applications: [
                  {
                    id: "r",
                    leaveType: "Sick Leave",
                    status: "APPROVED",
                    startDate: "2026-05-12",
                    endDate: "2026-05-12",
                    reason: "Rest",
                  },
                ],
              },
      }),
    );
    const view = renderParent(<ParentLeaveScreen />);
    await view.findByText(/Sick Leave/);
    act(() => {
      fireEvent.change(view.getByPlaceholderText("Explain the reason for absence"), {
        target: { value: "  Fever  " },
      });
    });
    act(() => {
      fireEvent.click(view.getByText("Submit Leave"));
    });
    await waitFor(() =>
      expect(
        fetchStub.mock.calls.some(
          ([, init]) =>
            init?.method === "POST" && JSON.parse(String(init.body)).generalReason === "Fever",
        ),
      ).toBe(true),
    );
  });
  it("does not use academic access as attendance permission", () => {
    const boot = makeParentBootstrap(1);
    boot.workspaces.identities.children[0]!.can_access_attendance = false;
    useAuthStore.getState().setBootstrap(boot);
    renderParent(<ParentAttendanceScreen />);
    renderParent(<ParentLeaveScreen />);
    expect(fetchStub).not.toHaveBeenCalled();
  });
  it("reads actual Razorpay status from the selected child's ledger on browser return", async () => {
    params.value = {
      orderId: "order-a",
      studentId: "child-1",
      provider: "CASHFREE",
      sandbox: "1",
      amountMinor: "700000",
    };
    fetchStub.mockImplementation(async () =>
      Response.json({
        data: {
          onlinePaymentOrders: [
            {
              id: "order-a",
              provider: "RAZORPAY",
              providerOrderId: "real",
              status: "CAPTURED",
              amountMinor: "1000",
              currency: "INR",
            },
          ],
        },
      }),
    );
    const view = renderParent(<ParentPaymentReturnScreen />);
    await view.findByText("Payment verified and recorded.");
    expect(view.queryByText(/Simulate Paid/)).toBeNull();
    expect(fetchStub.mock.calls.every(([url]) => String(url).endsWith("child-1/ledger"))).toBe(
      true,
    );
  });

  it("does not check the order when another child is selected", () => {
    params.value = { orderId: "order-a", studentId: "child-2" };
    const view = renderParent(<ParentPaymentReturnScreen />);
    expect(view.getByText(/Order unavailable/)).toBeTruthy();
    expect(fetchStub).not.toHaveBeenCalled();
  });
});
describe("Parent communication and campus services", () => {
  beforeEach(() => {
    useAuthStore.getState().setAccessToken("parent-token");
    useAuthStore.getState().setBootstrap(makeParentBootstrap(2));
    useAuthStore.getState().setSelectedChildId("child-1");
  });
  it("renders the real message schema and sends a bodyText reply", async () => {
    params.value = { id: "thread" };
    fetchStub.mockImplementation(async (_url, init) =>
      Response.json({
        data:
          init?.method === "POST"
            ? { conversationId: "thread" }
            : {
                id: "thread",
                status: "OPEN",
                subject: "Geometry",
                messages: [
                  {
                    id: "a",
                    senderKind: "TEACHER",
                    body: "Class at ten",
                    sentAt: "2026-01-01T04:30:00Z",
                  },
                ],
              },
      }),
    );
    const view = renderParent(<Conversation />);
    await view.findByText("Class at ten");
    act(() => {
      fireEvent.change(view.getByPlaceholderText("Write a reply..."), {
        target: { value: " Okay " },
      });
    });
    act(() => {
      fireEvent.click(view.getByText("Send"));
    });
    await waitFor(() =>
      expect(
        fetchStub.mock.calls.some(
          ([, init]) =>
            init?.method === "POST" && JSON.parse(String(init.body)).bodyText === "Okay",
        ),
      ).toBe(true),
    );
  });
  it("clears a typed reply when the selected child changes", async () => {
    params.value = { id: "thread" };
    fetchStub.mockImplementation(async () =>
      Response.json({ data: { id: "thread", status: "OPEN", subject: "Class", messages: [] } }),
    );
    const view = renderParent(<Conversation />);
    const field = await view.findByPlaceholderText("Write a reply...");
    act(() => {
      fireEvent.change(field, { target: { value: "Previous child draft" } });
    });
    act(() => {
      useAuthStore.getState().setSelectedChildId("child-2");
    });
    expect(((await view.findByPlaceholderText("Write a reply...")) as HTMLInputElement).value).toBe(
      "",
    );
  });
  it("acknowledges a notice with the active child", async () => {
    const boot = makeParentBootstrap(1);
    Object.assign(boot, { permissions: ["school.communication.view"] });
    useAuthStore.getState().setBootstrap(boot);
    fetchStub.mockImplementation(async (url) =>
      Response.json({
        data: String(url).includes("announcements")
          ? [{ id: "notice", title: "School play", requiresAcknowledgement: true }]
          : { items: [], teachers: [], threads: [] },
      }),
    );
    const view = renderParent(<Messages />);
    const ack = await view.findByText("Acknowledge");
    act(() => {
      fireEvent.click(ack);
    });
    await waitFor(() =>
      expect(
        fetchStub.mock.calls.some(
          ([, init]) =>
            init?.method === "PATCH" && JSON.parse(String(init.body)).studentId === "child-1",
        ),
      ).toBe(true),
    );
  });
  it("does not request child data without permission", () => {
    const boot = makeParentBootstrap(1);
    Object.assign(boot.workspaces.identities.children[0], {
      can_access_documents: false,
      can_access_academics: false,
      can_receive_notices: false,
    });
    useAuthStore.getState().setBootstrap(boot);
    params.value = { id: "thread" };
    renderParent(<Conversation />);
    renderParent(<Meetings />);
    renderParent(<Messages />);
    renderParent(<Documents />);
    expect(fetchStub).not.toHaveBeenCalled();
  });
  it("shows only meetings for the selected child, with school-local times", async () => {
    const booking = {
      id: "a",
      teacherName: "Teacher",
      status: "PENDING",
      studentId: "child-1",
      startTime: "2027-01-01T03:30:00Z",
      endTime: "2027-01-01T04:00:00Z",
      title: "Science PTM",
      meetingId: "m",
    };
    fetchStub.mockImplementation(async () =>
      Response.json({
        data: {
          children: [{ id: "child-1" }, { id: "child-2" }],
          bookings: [booking, { ...booking, id: "b", title: "Math PTM", studentId: "child-2" }],
          slots: [],
        },
      }),
    );
    const view = renderParent(<Meetings />);
    await view.findByText(/Science PTM/);
    expect(view.container.textContent).toContain("9:00");
    expect(view.container.textContent).not.toContain("Math PTM");
  });
  it("opens school documents in the authenticated document viewer", async () => {
    fetchStub.mockImplementation(async () =>
      Response.json({
        data: {
          studentId: "child-1",
          documents: [
            {
              id: "a",
              title: "Art award",
              category: "CERTIFICATE",
              createdAt: "2026-03-03",
              downloadUrl: "/api/v1/private",
              mimeType: "image/png",
            },
          ],
          reportCards: [],
          admitCards: [],
          certificates: [],
          feeReceipts: [],
        },
      }),
    );
    const view = renderParent(<Documents />);
    const open = await view.findByText("Open");
    act(() => {
      fireEvent.click(open);
    });
    expect(routerPush).toHaveBeenCalledWith(
      expect.objectContaining({
        params: expect.objectContaining({
          sensitive: "1",
          path: "/api/v1/private",
          mimeType: "image/png",
        }),
      }),
    );
  });
  it("shows library history and distinguishes missing transport from a loading error", async () => {
    fetchStub.mockImplementation(async (url) =>
      Response.json({
        data: String(url).includes("library")
          ? {
              hasMembership: true,
              loans: [
                {
                  id: "loan",
                  bookTitle: "Geometry",
                  barcode: "GEO",
                  status: "RETURNED",
                  dueAt: "2026-01-01",
                  issuedAt: "2025-01-01",
                  fineQuotedMinor: "0",
                },
              ],
            }
          : { hostel: null, transport: null },
      }),
    );
    const library = renderParent(<Library />);
    await library.findByText("Geometry");
    const view = renderParent(<Transport />);
    await view.findByText("No transport or hostel allocation");
  });
});
describe("Parent release checks", () => {
  beforeEach(() => {
    useAuthStore.getState().setAccessToken("parent-token");
    useAuthStore.getState().setBootstrap(makeParentBootstrap(2));
  });
  it("names the selected child in Hindi, supports the picker and announces offline state in dark mode", async () => {
    function Picker() {
      const { scheme } = useAppTheme();
      const state = useAuthStore();
      const change = useSwitchParentChild();
      return (
        <>
          <span>{scheme}</span>
          <NetworkStatusBanner isConnected={false} />
          <ChildSwitcher
            childrenList={state.bootstrap!.workspaces.identities.children}
            selectedChildId={state.selectedChildId}
            onSelectChild={(id) => void change(id)}
          />
        </>
      );
    }
    const view = renderParent(<Picker />, "hi", "dark");
    expect(view.getByText("dark")).toBeTruthy();
    expect(view.getByText("इंटरनेट कनेक्शन नहीं है।")).toBeTruthy();
    act(() => {
      fireEvent.click(view.getByLabelText(/बच्चा बदलें.*Aarav/));
    });
    act(() => {
      fireEvent.click(view.getByLabelText(/Anaya Sharma.*Grade 2/));
    });
    await view.findByLabelText(/बच्चा बदलें.*Anaya/);
    expect(useAuthStore.getState().selectedChildId).toBe("child-2");
  });
  it("refreshes only the active child's private queries on reconnect", async () => {
    const qc = new QueryClient();
    const a = ["parent-thread", "child-1", "t"],
      b = ["parent-fees", "child-2"],
      publicKey = ["school"];
    for (const key of [a, b, publicKey]) qc.setQueryData(key, 1);
    await refreshParentChildQueries(qc, "child-1");
    expect(qc.getQueryState(a)?.isInvalidated).toBe(true);
    expect(qc.getQueryState(b)?.isInvalidated).toBe(false);
    expect(qc.getQueryState(publicKey)?.isInvalidated).toBe(false);
    qc.clear();
  });
  it("scopes search to the selected child and clears a search after switching", async () => {
    fetchStub.mockImplementation(async () => Response.json({ data: { groups: [] } }));
    const view = renderParent(<Search />);
    const input = view.getByPlaceholderText(/Search homework/);
    act(() => {
      fireEvent.change(input, { target: { value: "Math" } });
    });
    await waitFor(() =>
      expect(fetchStub.mock.calls.some(([url]) => String(url).includes("studentId=child-1"))).toBe(
        true,
      ),
    );
    act(() => {
      useAuthStore.getState().setSelectedChildId("child-2");
    });
    expect((view.getByPlaceholderText(/Search homework/) as HTMLInputElement).value).toBe("");
    expect(view.queryByText("Fees")).toBeNull();
  });
});
