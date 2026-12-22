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
    throw new Error(`Unmocked fetch in Phase 04 test: ${String(input)}`);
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
import AdminManageScreen from "../app/(admin)/manage";
import AdminMoreScreen from "../app/(admin)/more";
import SchoolSettingsOverviewScreen from "../app/(leadership)/settings";
import SchoolUsersDirectoryScreen from "../app/(leadership)/users";
import SchoolBrandingScreen from "../app/(leadership)/branding";
import SchoolSubscriptionOverviewScreen from "../app/(leadership)/subscription";
import SchoolActivityLogsScreen from "../app/(leadership)/activity";
import SchoolWebsiteScreen from "../app/(leadership)/website";
import FinanceDashboardScreen from "../app/(leadership)/finance/index";

function makePhase4Bootstrap(permissionsOverride?: string[]): MobileBootstrapPayload {
  return {
    user: {
      id: "admin-4",
      fullName: "Meera Admin",
      email: "admin@sunrise-demo.local",
      initials: "MA",
      twoFactorVerified: true,
      requiresTwoFactor: false,
      sessionId: "sess-a-4",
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
      accentColorHex: "#1D4ED8",
      darkAccentColorHex: "#60A5FA",
      defaultLanguage: "en",
      timezone: "Asia/Kolkata",
      currency: "INR",
    },
    branch: {
      currentBranch: { id: "br-1", name: "Main Campus", code: "MAIN" },
      authorizedBranches: [{ id: "br-1", name: "Main Campus", code: "MAIN" }],
      canSwitchBranch: false,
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
      roleKeys: ["SCHOOL_ADMIN"],
      roleNames: ["School Admin"],
      operationalRoles: {
        librarian: true,
        transport: true,
        hostel: true,
        inventory: true,
        reception: true,
      },
      identities: { student: null, employee: null, children: [] },
    },
    capabilities: {
      permissions: permissionsOverride ?? [
        "school.view",
        "students.view",
        "students.create",
        "students.generate_id_card",
        "guardians.view",
        "employees.view",
        "hr.view",
        "hr.reports.view",
        "admissions.view",
        "academics.view",
        "academic_sessions.view",
        "timetable.view",
        "timetable.manage_substitutions",
        "attendance.view",
        "exams.view",
        "school.finance.dashboard.view",
        "school.fees.collect",
        "school.finance.expenses.view",
        "school.finance.reports.view",
        "school.payroll.view",
        "school.website.view",
        "users.view",
        "library.view",
        "transport.view",
        "hostel.view",
        "inventory.view",
        "visitors.view",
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
    unreadNotificationCount: 0,
  } as unknown as MobileBootstrapPayload;
}

const mountedRoots: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

function renderScreen(node: React.ReactElement, language: "en" | "hi" = "en") {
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
  useAuthStore.getState().setAccessToken("tok-admin-4");
  useAuthStore.getState().setBootstrap(makePhase4Bootstrap());
  useAuthStore.getState().setActiveRole("ADMIN");
});

afterEach(() => {
  while (mountedRoots.length > 0) {
    const item = mountedRoots.pop()!;
    act(() => item.root.unmount());
    item.container.remove();
  }
});

describe("Phase 04 — School Admin Mobile Application (Part 2 Final)", () => {
  it("renders searchable Manage hub with all 5 §05 groups and filters dynamically", async () => {
    const tree = renderScreen(<AdminManageScreen />);
    expect(tree.getByText("Academics")).toBeTruthy();
    expect(tree.getByText("Finance")).toBeTruthy();
    expect(tree.getByText("Operations")).toBeTruthy();
    expect(tree.getByText("Communication")).toBeTruthy();
    expect(tree.getByText("Digital Management")).toBeTruthy();

    await act(async () => {
      fireEvent.change(tree.getByPlaceholderText("Search modules"), {
        target: { value: "payroll" },
      });
    });
    expect(tree.getByText("Payroll")).toBeTruthy();
    expect(tree.queryByText("School Website")).toBeNull();
  });

  it("renders More hub administration entries and hides Users when users.view is missing", () => {
    const full = renderScreen(<AdminMoreScreen />);
    expect(full.getByText("School Settings")).toBeTruthy();
    expect(full.getByText("App Branding & Release")).toBeTruthy();
    expect(full.getByText("Users & Roles")).toBeTruthy();
    expect(full.getByText("Subscription & Billing")).toBeTruthy();
    expect(full.getByText("Activity Logs")).toBeTruthy();

    useAuthStore.getState().setBootstrap(makePhase4Bootstrap(["school.view"]));
    const limited = renderScreen(<AdminMoreScreen />);
    expect(limited.queryByText("Users & Roles")).toBeNull();

    const deniedUsers = renderScreen(<SchoolUsersDirectoryScreen />);
    expect(deniedUsers.getByText("Viewing school users requires users.view permission.")).toBeTruthy();
  });

  it("renders Settings, Users, Branding, Subscription, Activity & Website tabs from real contracts", async () => {
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/settings/profile")) {
        return Response.json({
          data: {
            school: { name: "Sunrise Public School", code: "SPS-DEMO-001", status: "ACTIVE", currency: "INR", timezone: "Asia/Kolkata" },
            profile: { city: "Pune", officialEmail: "office@sunrise-demo.local" },
            settings: { defaultLanguage: "en", timezone: "Asia/Kolkata", currency: "INR" },
          },
        });
      }
      if (url.pathname.includes("/settings/branches")) {
        return Response.json({ data: { branches: [{ id: "br-1", name: "Main Campus", code: "MAIN", city: "Pune", isActive: true }] } });
      }
      if (url.pathname.includes("/settings/users")) {
        return Response.json({
          data: {
            users: [
              {
                id: "m-1",
                status: "ACTIVE",
                user: { displayName: "Anita Rao", email: "anita@sunrise-demo.local", status: "ACTIVE" },
                branches: [{ branch: { name: "Main Campus" } }],
                roleAssignments: [{ role: { name: "Accountant", key: "ACCOUNTANT" } }],
              },
            ],
          },
        });
      }
      if (url.pathname.includes("/settings/mobile")) {
        return Response.json({
          data: {
            schoolName: "Sunrise Public School",
            schoolCode: "SPS-DEMO-001",
            policy: { accentColorHex: "#1D4ED8", darkAccentColorHex: "#60A5FA", biometricLockAllowed: true, offlineDraftsEnabled: true, pushNotificationsEnabled: true, defaultLanguage: "en" },
            activeDevices: [{ platform: "ANDROID", count: 42 }],
          },
        });
      }
      if (url.pathname.includes("/billing/overview")) {
        return Response.json({
          data: {
            subscription: { status: "ACTIVE", billingCycle: "ANNUAL", snapshot: { planName: "School Cloud Pro" }, currentPeriodEnd: "2027-03-31T00:00:00.000Z" },
            invoices: [{ id: "inv-1", status: "PAID" }],
          },
        });
      }
      if (url.pathname.includes("/school/activity")) {
        return Response.json({
          data: {
            items: [{ id: "a1", action: "ROLE_UPDATED", summary: "Assigned Accountant role", actorName: "Meera Admin", branchName: "Main Campus", createdAt: "2026-12-22T07:00:00.000Z" }],
          },
        });
      }
      if (url.pathname.includes("/website/overview")) {
        return Response.json({
          data: {
            hasWebsite: true,
            websiteName: "Sunrise Web",
            statusCode: "DRAFT",
            statusLabel: "Draft",
            liveUrl: null,
            templateName: "Heritage Modern",
            totalPages: 4,
            publishedPages: 2,
            draftPages: 2,
            mediaCount: 8,
            approvedMediaCount: 6,
            setupProgressPct: 75,
            seoProgressPct: 60,
            lastPublishedAt: null,
          },
        });
      }
      if (url.pathname.includes("/website/pages")) {
        return Response.json({ data: { pages: [{ id: "p1", title: "Admissions", slug: "admissions", status: "PUBLISHED" }] } });
      }
      if (url.pathname.includes("/website/media")) {
        return Response.json({ data: { items: [{ id: "md1", title: "Campus Front Banner", status: "ACTIVE" }] } });
      }
      throw new Error(`Unexpected fetch: ${url.pathname}`);
    });

    const settingsTree = renderScreen(<SchoolSettingsOverviewScreen />);
    await waitFor(() => expect(settingsTree.getByText("office@sunrise-demo.local")).toBeTruthy());

    const usersTree = renderScreen(<SchoolUsersDirectoryScreen />);
    await waitFor(() => expect(usersTree.getByText("Anita Rao")).toBeTruthy());

    const brandTree = renderScreen(<SchoolBrandingScreen />);
    await waitFor(() => expect(brandTree.getByText("42")).toBeTruthy());

    const subTree = renderScreen(<SchoolSubscriptionOverviewScreen />);
    await waitFor(() => expect(subTree.getByText("School Cloud Pro")).toBeTruthy());

    const actTree = renderScreen(<SchoolActivityLogsScreen />);
    await waitFor(() => expect(actTree.getByText("Assigned Accountant role")).toBeTruthy());

    const webTree = renderScreen(<SchoolWebsiteScreen />);
    await waitFor(() => expect(webTree.getByText("Sunrise Web")).toBeTruthy());
    await act(async () => {
      fireEvent.click(webTree.getByRole("tab", { name: "Media" }));
    });
    await waitFor(() => expect(webTree.getByText("Campus Front Banner")).toBeTruthy());
  });

  it("formats FinanceDashboardScreen amounts with Hermes-safe formatMinorMoney (no float/BigInt Intl crash)", async () => {
    const origIntl = Intl.NumberFormat;
    const patchedIntl = function (locale?: string | string[], opts?: Intl.NumberFormatOptions) {
      const inst = new origIntl(locale, opts);
      const origFmt = inst.format.bind(inst);
      Object.defineProperty(inst, "format", {
        value: (val: unknown) => {
          if (typeof val === "bigint") throw new TypeError("Cannot convert BigInt to number");
          return origFmt(val as number);
        },
      });
      return inst;
    } as unknown as typeof Intl.NumberFormat;
    vi.stubGlobal("Intl", { ...Intl, NumberFormat: patchedIntl });

    try {
      fetchStub.mockImplementation(async (input) => {
        const url = new URL(String(input));
        if (url.pathname.includes("/finance/dashboard")) {
          return Response.json({
            data: {
              currency: "INR",
              feesCollectedTodayMinor: "5000000",
              feesCollectedThisMonthMinor: "18500000",
              totalOutstandingMinor: "4200000",
              totalOverdueMinor: "1100000",
              collectionPercentage: 81.5,
            },
          });
        }
        return Response.json({ data: { currency: "INR", totalOutstandingMinor: "4200000", items: [] } });
      });

      const finTree = renderScreen(<FinanceDashboardScreen />);
      await waitFor(() => expect(finTree.getByText("₹1,85,000")).toBeTruthy());
      expect(finTree.getByText("₹50,000")).toBeTruthy();
      expect(finTree.getByText("₹42,000")).toBeTruthy();
    } finally {
      vi.stubGlobal("Intl", { ...Intl, NumberFormat: origIntl });
    }
  });
});
