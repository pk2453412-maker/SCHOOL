// @vitest-environment jsdom
import React, { act } from "react";
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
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
    throw new Error(`Unmocked fetch in Phase 17 cashier test: ${String(input)}`);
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
  Redirect: ({ href }: { href: string }) => React.createElement("div", { "data-href": href }),
  useLocalSearchParams: () => ({ studentId: "stu-c1" }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), canGoBack: () => true }),
}));

import { AppLocalizationProvider } from "@/localization/i18n";
import { AppThemeProvider } from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";
import CollectFeeScreen from "../app/(leadership)/finance/collect";
import StudentFeeLedgerScreen from "../app/(leadership)/finance/ledger/[studentId]";
import AccountantReconciliationScreen from "../app/(accountant)/reconciliation";
import AccountantReportsScreen from "../app/(accountant)/reports";

function makeCashierBootstrap(perms: string[]): MobileBootstrapPayload {
  return {
    user: { id: "u-cash", fullName: "Kiran Cashier", email: "cashier@school.test", initials: "KC" },
    school: {
      id: "school-1",
      name: "Sunrise Academy",
      shortName: "Sunrise",
      code: "SPS-1",
      slug: "sunrise",
      status: "ACTIVE",
      logoUrl: null,
      accentColorHex: "#2563EB",
      darkAccentColorHex: "#60A5FA",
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
      currentSession: { id: "as-1", name: "2026-27", isCurrent: true },
      availableSessions: [{ id: "as-1", name: "2026-27", isCurrent: true }],
      isHistorical: false,
      isLocked: false,
    },
    workspaces: {
      schools: [],
      availableRoles: ["ADMIN"],
      activeRole: "ADMIN",
      roleKeys: ["ACCOUNTANT"],
      roleNames: ["Accountant"],
      identities: { student: null, employee: null, children: [] },
      operationalRoles: { librarian: false, transport: false, hostel: false, inventory: false, reception: false },
    },
    capabilities: {
      enabledFeatures: ["fees", "finance", "accounting"],
      permissions: perms,
      schoolWidePermissions: [],
    },
  } as unknown as MobileBootstrapPayload;
}

const roots: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];
function renderScreen(node: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      <QueryClientProvider client={qc}>
        <AppThemeProvider>
          <AppLocalizationProvider userLanguage="en">{node}</AppLocalizationProvider>
        </AppThemeProvider>
      </QueryClientProvider>,
    );
  });
  roots.push({ root, container });
  return { ...getQueriesForElement(container), container };
}

beforeEach(() => {
  fetchStub.mockReset();
  useAuthStore.getState().resetAll();
  useAuthStore.getState().setAccessToken("tok-cash");
  useAuthStore.getState().setBootstrap(
    makeCashierBootstrap(["fees.collect", "school.fees.collect", "fees.view", "school.fees.issue_receipt", "school.finance.reconcile"]),
  );
});

afterEach(() => {
  while (roots.length > 0) {
    const r = roots.pop()!;
    act(() => r.root.unmount());
    r.container.remove();
  }
});

describe("Phase 17 Cashier Mobile Collection, Ledger, Reconciliation & Reports", () => {
  it("supports CHEQUE collection and FIFO allocation across multiple unpaid invoices", async () => {
    fetchStub.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/fees/students/stu-c1/ledger")) {
        return Response.json({
          data: {
            currency: "INR",
            student: { id: "stu-c1", name: "Rohan Mehta", admissionNumber: "ADM-01", className: "Class 6" },
            totals: { totalInvoicedMinor: "200000", totalCollectedMinor: "0", totalOutstandingMinor: "200000", totalOverdueMinor: "0" },
            invoices: [
              { id: "inv-1", invoiceNumber: "INV-1", totalMinor: "100000", outstandingMinor: "100000", derivedStatus: "ISSUED", dueDate: "2026-04-10" },
              { id: "inv-2", invoiceNumber: "INV-2", totalMinor: "100000", outstandingMinor: "100000", derivedStatus: "ISSUED", dueDate: "2026-07-10" },
            ],
            payments: [],
          },
        });
      }
      if (url.includes("/api/v1/school/fees/payments") && init?.method === "POST") {
        return Response.json({ data: { payment: { id: "pay-1", status: "PENDING_VERIFICATION", amountMinor: "200000" }, receipt: null } });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    const view = renderScreen(<CollectFeeScreen />);
    await waitFor(() => expect(view.getByText(/INV-2/)).toBeTruthy());

    await act(async () => {
      fireEvent.click(view.getByText("CHEQUE"));
    });
    const chequeInput = await view.findByPlaceholderText("441209");
    const bankInput = view.getByPlaceholderText("State Bank");
    const amountInput = view.getByPlaceholderText("1500.00");
    await act(async () => {
      fireEvent.change(amountInput, { target: { value: "2000.00" } });
      fireEvent.change(chequeInput, { target: { value: "445566" } });
      fireEvent.change(bankInput, { target: { value: "SBI Main" } });
    });

    fireEvent.click(view.getByText("Review & Record Payment"));
    const confirmBtn = await view.findByText("Confirm Payment");
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      const postCall = fetchStub.mock.calls.find(([u, i]) => String(u).includes("/fees/payments") && i?.method === "POST");
      expect(postCall).toBeDefined();
      const body = JSON.parse(String(postCall?.[1]?.body)) as {
        method: string;
        chequeNumber: string;
        verifyImmediately: boolean;
        allocations: Array<{ invoiceId: string; amountDecimal: string }>;
      };
      expect(body.method).toBe("CHEQUE");
      expect(body.chequeNumber).toBe("445566");
      expect(body.verifyImmediately).toBe(false);
      expect(body.allocations).toEqual([
        { invoiceId: "inv-1", amountDecimal: "1000.00" },
        { invoiceId: "inv-2", amountDecimal: "1000.00" },
      ]);
    });
  });

  it("allows Cashier (fees.collect without finance.dashboard.view) to open Student Fee Ledger", async () => {
    useAuthStore.getState().setBootstrap(makeCashierBootstrap(["fees.collect"]));
    fetchStub.mockResolvedValue(
      Response.json({
        data: {
          currency: "INR",
          student: { id: "stu-c1", admissionNumber: "ADM-01", name: "Rohan Mehta", className: "Class 6" },
          totals: { totalInvoicedMinor: "100000", totalCollectedMinor: "0", totalOutstandingMinor: "100000", totalOverdueMinor: "0" },
          invoices: [],
          payments: [],
        },
      }),
    );

    const view = renderScreen(<StudentFeeLedgerScreen />);
    await waitFor(() => expect(view.getByText("Rohan Mehta")).toBeTruthy());
  });

  it("renders real backend cashSessions & bankbooks in ReconciliationScreen and incomeAndExpenditure in ReportsScreen", async () => {
    fetchStub.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/finance/reconciliation")) {
        return Response.json({
          data: {
            currency: "INR",
            cashSessions: [
              {
                id: "cs-1",
                registerName: "Counter 1 Drawer",
                status: "CLOSED",
                openingBalanceMinor: "100000",
                expectedClosingMinor: "1250000",
                varianceMinor: "-20000",
                requiresVarianceReview: true,
              },
            ],
            bankbooks: [
              {
                bankAccountId: "ba-1",
                label: "HDFC Main",
                bankName: "HDFC Bank",
                maskedAccount: "****4321",
                closingBalanceMinor: "4500000",
              },
            ],
          },
        });
      }
      if (url.includes("/finance/reports")) {
        return Response.json({
          data: {
            statements: {
              currency: "INR",
              incomeAndExpenditure: {
                totalIncomeMinor: "7500000",
                totalExpenseMinor: "2500000",
                netSurplusOrDeficitMinor: "5000000",
              },
              trialBalance: {
                rows: [
                  { accountCode: "1010", accountName: "Cash Drawer", closingDebitMinor: "1250000", closingCreditMinor: "0" },
                ],
              },
            },
            cashAndBank: {
              cashSessions: [{ id: "cs-1", registerName: "Counter 1", status: "OPEN", openingBalanceMinor: "0", expectedClosingMinor: "1250000" }],
              bankbooks: [{ bankAccountId: "ba-1", label: "HDFC Main", closingBalanceMinor: "4500000" }],
            },
          },
        });
      }
      if (url.includes("/accounting/trial-balance")) return Response.json({ data: { currency: "INR", rows: [] } });
      if (url.includes("/fees/outstanding")) return Response.json({ data: { currency: "INR", totalOutstandingMinor: "300000", items: [] } });
      throw new Error(`Unexpected fetch: ${url}`);
    });

    const recView = renderScreen(<AccountantReconciliationScreen />);
    await waitFor(() => expect(recView.getByText("Counter 1 Drawer")).toBeTruthy());
    expect(recView.getAllByText("₹12,500").length).toBeGreaterThanOrEqual(1);
    expect(recView.getAllByText("₹45,000").length).toBeGreaterThanOrEqual(1);
    expect(recView.getByText("VARIANCE")).toBeTruthy();

    const repView = renderScreen(<AccountantReportsScreen />);
    await waitFor(() => expect(repView.getByText("₹75,000")).toBeTruthy());
    expect(repView.getByText("₹25,000")).toBeTruthy();
    expect(repView.getByText("₹50,000")).toBeTruthy();
    expect(repView.getByText("1010 · Cash Drawer")).toBeTruthy();
  });
});

