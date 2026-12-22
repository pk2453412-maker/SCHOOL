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
    throw new Error(`Unmocked fetch in accountant test: ${String(input)}`);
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
import AccountantTabsLayout from "../app/(accountant)/_layout";
import AccountantHomeScreen from "../app/(accountant)/index";
import AccountantFeesScreen from "../app/(accountant)/fees";
import AccountantAccountsScreen from "../app/(accountant)/accounts";
import AccountantReportsScreen from "../app/(accountant)/reports";
import AccountantMoreScreen from "../app/(accountant)/more";
import AccountantJournalCreateScreen from "../app/(accountant)/journal-create";

function makeAccountantBootstrap(): MobileBootstrapPayload {
  return {
    user: {
      id: "acct-user-1",
      fullName: "Asha Accounts",
      email: "accountant@sunrise-demo.local",
      initials: "AA",
      twoFactorVerified: false,
      requiresTwoFactor: false,
      sessionId: "sess-a-1",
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
      roleKeys: ["ACCOUNTANT"],
      roleNames: ["Accountant"],
      operationalRoles: {
        librarian: false,
        transport: false,
        hostel: false,
        inventory: false,
      },
      identities: {
        student: null,
        employee: { id: "emp-a1", employeeCode: "EMP-201", isTeacher: false, isClassTeacher: false },
        children: [],
      },
    },
    enabledFeatures: ["finance", "fees", "accounting", "payroll"],
    capabilities: {
      permissions: [
        "school.finance.dashboard.view",
        "school.fees.collect",
        "school.fees.view",
        "school.finance.expenses.manage",
        "school.finance.expenses.approve",
        "school.accounting.view",
      ],
      enabledFeatures: ["finance", "fees", "accounting", "payroll"],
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

function renderAccountant(node: React.ReactElement, language: "en" | "hi" = "en") {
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
  useAuthStore.getState().setAccessToken("tok-accountant");
  useAuthStore.getState().setBootstrap(makeAccountantBootstrap());
  useAuthStore.getState().setActiveRole("ADMIN");
});

afterEach(() => {
  while (mountedRoots.length > 0) {
    const item = mountedRoots.pop()!;
    act(() => item.root.unmount());
    item.container.remove();
  }
});

describe("Accountant mobile workspace screens (Phase 3)", () => {
  it("renders exactly five bottom tabs and keeps workflow sub-routes hidden", () => {
    const tree = renderAccountant(<AccountantTabsLayout />);
    const visible = Array.from(tree.container.querySelectorAll("[data-tab-hidden='false']"));
    const hidden = Array.from(tree.container.querySelectorAll("[data-tab-hidden='true']"));

    expect(visible.map((el) => el.getAttribute("data-tab-title"))).toEqual([
      "Home",
      "Fees",
      "Accounts",
      "Reports",
      "More",
    ]);
    expect(hidden.map((el) => el.getAttribute("data-tab-name"))).toEqual([
      "add-expense",
      "add-income",
      "refunds",
      "journal-create",
      "reconciliation",
      "budgets",
      "procurement",
    ]);
  });

  it("renders Home tabs in Hindi without falling back to English tab titles", () => {
    const tree = renderAccountant(<AccountantTabsLayout />, "hi");
    const visible = Array.from(tree.container.querySelectorAll("[data-tab-hidden='false']"));
    expect(visible.map((el) => el.getAttribute("data-tab-title"))).toEqual([
      "होम",
      "शुल्क",
      "खाते",
      "रिपोर्ट",
      "अधिक",
    ]);
  });

  it("blocks non-accountant sessions from entering /(accountant) layout", () => {
    const studentBoot = makeAccountantBootstrap();
    studentBoot.workspaces.availableRoles = ["STUDENT"];
    studentBoot.workspaces.roleKeys = ["STUDENT"];
    (studentBoot as unknown as { capabilities: { permissions: string[] } }).capabilities.permissions = [];
    useAuthStore.getState().setBootstrap(studentBoot);
    useAuthStore.getState().setActiveRole("STUDENT");

    const tree = renderAccountant(<AccountantTabsLayout />);
    expect(tree.container.querySelector("[data-tab-name='index']")).toBeNull();
    expect(tree.container.querySelector("[data-href]")).not.toBeNull();
  });

  it("renders Accountant Home KPIs, collection rate, and overdue spotlight accurately", async () => {
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/finance/dashboard")) {
        return Response.json({
          data: {
            currency: "INR",
            feesCollectedTodayMinor: "1500000",
            feesCollectedThisMonthMinor: "24500050",
            totalOutstandingMinor: "8200000",
            totalOverdueMinor: "1200000",
            collectionPercentage: 74.9,
          },
        });
      }
      if (url.pathname.includes("/fees/outstanding")) {
        return Response.json({
          data: {
            currency: "INR",
            totalOutstandingMinor: "8200000",
            items: [
              {
                invoiceId: "inv-1",
                invoiceNumber: "INV-2026-001",
                studentId: "stu-1",
                studentName: "Aarav Sharma",
                admissionNumber: "SPS-1001",
                outstandingMinor: "1200000",
                daysOverdue: 14,
                status: "OVERDUE",
              },
            ],
          },
        });
      }
      throw new Error(`Unexpected fetch: ${url.pathname}`);
    });

    const tree = renderAccountant(<AccountantHomeScreen />);
    await waitFor(() => expect(tree.getByText("₹15,000")).toBeTruthy());
    expect(tree.getByText("₹2,45,000.50")).toBeTruthy();
    expect(tree.getByText("₹82,000")).toBeTruthy();
    expect(tree.getByText("74.9%")).toBeTruthy();
    expect(tree.getByText("Aarav Sharma")).toBeTruthy();
  });

  it("renders Fees screen and switches cleanly between Outstanding and Fee Structures", async () => {
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/fees/outstanding")) {
        return Response.json({
          data: {
            currency: "INR",
            totalOutstandingMinor: "450000",
            items: [
              {
                invoiceId: "inv-2",
                invoiceNumber: "INV-2026-002",
                studentId: "stu-2",
                studentName: "Diya Verma",
                admissionNumber: "SPS-1002",
                outstandingMinor: "450000",
                daysOverdue: 0,
                status: "PARTIALLY_PAID",
              },
            ],
          },
        });
      }
      if (url.pathname.includes("/fees/structures")) {
        return Response.json({
          data: {
            currency: "INR",
            structures: [
              {
                id: "st-1",
                name: "Grade 5 Annual 2026",
                academicClass: { name: "Grade 5" },
                branch: { name: "Main Campus" },
                items: [{ id: "i1", amountMinor: "1200000" }],
              },
            ],
          },
        });
      }
      throw new Error(`Unexpected fetch: ${url.pathname}`);
    });

    const tree = renderAccountant(<AccountantFeesScreen />);
    await waitFor(() => expect(tree.getByText("Diya Verma")).toBeTruthy());
    expect(tree.getByText("₹4,500")).toBeTruthy();

    fireEvent.click(tree.getByText("Fee Structures"));
    await waitFor(() => expect(tree.getByText("Grade 5 Annual 2026")).toBeTruthy());
    expect(tree.getByText("₹12,000")).toBeTruthy();
  });

  it("renders Accounts Journals tab with Post Journal action for DRAFT vouchers", async () => {
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/finance/expenses")) {
        return Response.json({ data: { currency: "INR", expenses: [], income: [] } });
      }
      if (url.pathname.includes("/accounting/journals")) {
        return Response.json({
          data: {
            journals: [
              {
                id: "jrn-1",
                journalNumber: "JRN-0001",
                transactionDate: "2026-12-20",
                description: "Cash bank deposit",
                status: "DRAFT",
                totalDebitMinor: "50025",
                totalCreditMinor: "50025",
              },
            ],
          },
        });
      }
      throw new Error(`Unexpected fetch: ${url.pathname}`);
    });

    const tree = renderAccountant(<AccountantAccountsScreen />);
    fireEvent.click(tree.getByText("Journals"));
    await waitFor(() => expect(tree.getByText(/JRN-0001/)).toBeTruthy());
    expect(tree.getByText("₹500.25")).toBeTruthy();
    expect(tree.getByText("Post Journal")).toBeTruthy();
  });

  it("renders Reports screen with authoritative minor-unit tiles and Trial Balance rows", async () => {
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/finance/reports")) {
        return Response.json({
          data: {
            statements: {
              currency: "INR",
              totals: {
                totalIncomeMinor: "5000000",
                totalExpenseMinor: "1200000",
                netSurplusMinor: "3800000",
              },
              rows: [
                { accountCode: "1010", accountName: "Cash in Hand", debitMinor: "2100000", creditMinor: "0" },
              ],
            },
            cashAndBank: {
              cashBalanceMinor: "2100000",
              bankBalanceMinor: "1700000",
            },
          },
        });
      }
      if (url.pathname.includes("/accounting/trial-balance")) {
        return Response.json({ data: { currency: "INR", rows: [] } });
      }
      if (url.pathname.includes("/fees/outstanding")) {
        return Response.json({ data: { currency: "INR", totalOutstandingMinor: "8200000", items: [] } });
      }
      throw new Error(`Unexpected fetch: ${url.pathname}`);
    });

    const tree = renderAccountant(<AccountantReportsScreen />);
    await waitFor(() => expect(tree.getByText("₹50,000")).toBeTruthy());
    expect(tree.getByText("₹12,000")).toBeTruthy();
    expect(tree.getByText("₹38,000")).toBeTruthy();
    expect(tree.getByText("₹21,000")).toBeTruthy();
    expect(tree.getByText("1010 · Cash in Hand")).toBeTruthy();
  });

  it("keeps Personal Employee Services strictly separated on More screen", () => {
    const tree = renderAccountant(<AccountantMoreScreen />);
    expect(tree.getByText("Refunds & Reversals")).toBeTruthy();
    expect(tree.getByText("Bank & Reconciliation")).toBeTruthy();
    expect(tree.getByText("Financial Years & Budgets")).toBeTruthy();
    expect(tree.getByText("My Payslips")).toBeTruthy();
    expect(
      tree.getByText("Personal employee records remain separate from school accounting."),
    ).toBeTruthy();
  });

  it("shows live BALANCED status in Journal Voucher screen", async () => {
    fetchStub.mockImplementation(async () =>
      Response.json({
        data: {
          accounts: [
            { id: "acc-1", code: "1010", name: "Cash", type: "ASSET" },
            { id: "acc-2", code: "4010", name: "Tuition Fee", type: "INCOME" },
          ],
        },
      }),
    );

    const tree = renderAccountant(<AccountantJournalCreateScreen />);
    await waitFor(() => expect(tree.getAllByText("1010 Cash").length).toBeGreaterThanOrEqual(2));
    expect(tree.getByText("UNBALANCED")).toBeTruthy();
    const input = tree.container.querySelector("input");
    if (input) {
      fireEvent.change(input, { target: { value: "1500.50" } });
      await waitFor(() => expect(tree.getByText("BALANCED")).toBeTruthy());
    }
  });
});
