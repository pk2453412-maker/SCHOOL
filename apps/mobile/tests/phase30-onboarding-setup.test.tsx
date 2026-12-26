// @vitest-environment jsdom
import React, { act } from "react";
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { createRequire } from "node:module";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getQueriesForElement, waitFor } from "@testing-library/dom";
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
    throw new Error(`Unmocked fetch in Phase 30 mobile test: ${String(input)}`);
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
import { useAuthStore } from "@/stores/auth.store";
import PrincipalSetupProgressScreen from "../app/(leadership)/principal/setup";
import AdminMoreScreen from "../app/(admin)/more";

function makeAdminBootstrap(permissions: string[]): MobileBootstrapPayload {
  return {
    user: {
      id: "usr-admin-1",
      fullName: "Synthetic School Admin",
      email: "admin@synthetic.local",
      initials: "SA",
      twoFactorVerified: true,
      requiresTwoFactor: false,
      sessionId: "sess-1",
      sessionExpiresAt: "2027-01-01T00:00:00.000Z",
    },
    school: {
      id: "sch-synth-1",
      name: "Horizon Synthetic School",
      shortName: "Horizon",
      code: "HOR01",
      slug: "horizon-synth",
      status: "ACTIVE",
      logoUrl: null,
      accentColorHex: "#1d4ed8",
      darkAccentColorHex: "#93c5fd",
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
      currentSession: { id: "ses-1", name: "2026-27", isCurrent: true },
      availableSessions: [{ id: "ses-1", name: "2026-27", isCurrent: true }],
      isHistorical: false,
      isLocked: false,
    },
    workspaces: {
      schools: [
        {
          schoolId: "sch-synth-1",
          schoolName: "Horizon Synthetic School",
          schoolCode: "HOR01",
          shortName: "Horizon",
          logoUrl: null,
          membershipId: "mem-1",
          roleNames: ["SCHOOL_ADMIN"],
          isCurrent: true,
        },
      ],
      availableRoles: ["ADMIN"],
      operationalRoles: {
        librarian: false,
        transport: false,
        hostel: false,
        inventory: false,
        reception: false,
      },
      identities: { student: null, employee: null, children: [] },
      roleKeys: ["SCHOOL_ADMIN"],
      roleNames: ["SCHOOL_ADMIN"],
    } as unknown as MobileBootstrapPayload["workspaces"],
    capabilities: {
      permissions,
      enabledFeatures: ["students", "academics", "website"],
      activeModuleCount: 3,
      flags: {},
    } as unknown as MobileBootstrapPayload["capabilities"],
    branding: {},
    unreadNotificationCount: 0,
  } as unknown as MobileBootstrapPayload;
}

const roots: Array<{ unmount: () => void; container: HTMLElement }> = [];

function renderWithApp(node: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      React.createElement(
        QueryClientProvider,
        { client: qc },
        React.createElement(
          AppLocalizationProvider,
          null,
          React.createElement(AppThemeProvider, null, node),
        ),
      ),
    );
  });
  const entry = { unmount: () => root.unmount(), container };
  roots.push(entry);
  return { container, ...getQueriesForElement(container) };
}

describe("Phase 30 — Mobile Onboarding Readiness & Permission Gates", () => {
  beforeEach(() => {
    fetchStub.mockReset();
    useAuthStore.getState().setAccessToken("tok-synth");
  });

  afterEach(() => {
    while (roots.length > 0) {
      const r = roots.pop()!;
      act(() => r.unmount());
      r.container.remove();
    }
  });

  it("consumes real /api/v1/school/setup schema (completionPercent, requiredDone, requiredTotal, futureSteps)", async () => {
    useAuthStore.getState().setBootstrap(makeAdminBootstrap(["settings.view", "school.dashboard.view"]));
    fetchStub.mockImplementation(async (input) => {
      if (String(input).includes("/api/v1/school/setup")) {
        return Response.json({
          data: {
            completionPercent: 75,
            requiredDone: 6,
            requiredTotal: 8,
            currentSteps: [
              {
                key: "school_profile",
                label: "Complete school profile",
                description: "Legal details & contacts",
                completed: true,
                required: true,
                href: "/portal/settings/school",
              },
              {
                key: "branding",
                label: "Upload school logo branding",
                description: "Upload a logo",
                completed: false,
                required: true,
                href: "/portal/settings/branding",
              },
            ],
            futureSteps: [{ key: "attendance_daily", label: "Daily attendance", phase: "Ready to configure" }],
          },
        });
      }
      throw new Error(`Unexpected URL: ${String(input)}`);
    });

    const view = renderWithApp(React.createElement(PrincipalSetupProgressScreen));
    await waitFor(() => expect(view.getByText("75%")).toBeTruthy());
    expect(view.getByText("6/8")).toBeTruthy();
    expect(view.getByText("6 of 8 steps")).toBeTruthy();
    expect(view.getByText("Daily attendance")).toBeTruthy();
  });

  it("exposes Setup Readiness in AdminMoreScreen only when setup permission is granted", () => {
    useAuthStore.getState().setBootstrap(makeAdminBootstrap(["settings.view"]));
    const permitted = renderWithApp(React.createElement(AdminMoreScreen));
    expect(permitted.getByText("Setup Readiness")).toBeTruthy();

    useAuthStore.getState().setBootstrap(makeAdminBootstrap(["students.view"]));
    const denied = renderWithApp(React.createElement(AdminMoreScreen));
    expect(denied.queryByText("Setup Readiness")).toBeNull();
  });
});
