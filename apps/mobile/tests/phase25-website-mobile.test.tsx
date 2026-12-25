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
    throw new Error(`Unmocked fetch in Phase 25 mobile test: ${String(input)}`);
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
import SchoolWebsiteScreen from "../app/(leadership)/website";
import PrincipalWebsiteCmsScreen from "../app/(leadership)/principal/website-cms";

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
  useAuthStore.getState().setAccessToken("tok-site");
  useAuthStore.getState().setBootstrap({
    user: { id: "u-adm", fullName: "Priya Admin", email: "admin@school.test", initials: "PA" },
    school: { id: "school-1", name: "Sunrise", shortName: "Sunrise", code: "S1", slug: "sunrise", status: "ACTIVE", defaultLanguage: "en", timezone: "Asia/Kolkata", currency: "INR" },
    branch: { currentBranch: { id: "br-1", name: "Main", code: "M" }, authorizedBranches: [{ id: "br-1", name: "Main", code: "M" }], canSwitchBranch: false, canViewAllBranches: true },
    academicSession: { currentSession: { id: "as-1", name: "2026-27", isCurrent: true }, availableSessions: [], isHistorical: false, isLocked: false },
    workspaces: {
      schools: [],
      availableRoles: ["ADMIN"],
      activeRole: "ADMIN",
      roleKeys: ["SCHOOL_ADMIN"],
      roleNames: ["School Admin"],
      identities: { student: null, employee: null, children: [] },
      operationalRoles: {},
    },
    capabilities: {
      enabledFeatures: ["website-builder"],
      permissions: ["school.website.view", "school.website.publish", "school.cms.notices.manage", "school.cms.events.manage"],
      schoolWidePermissions: [],
      mobilePolicy: { biometricLockAllowed: false, offlineDraftsEnabled: false, lowBandwidthDefault: false, pushNotificationsEnabled: true },
    },
  } as unknown as MobileBootstrapPayload);
});

afterEach(() => {
  while (roots.length > 0) {
    const r = roots.pop()!;
    act(() => r.root.unmount());
    r.container.remove();
  }
});

describe("Phase 25 Mobile Website Overview & Release Actions Integrity", () => {
  it("renders website overview metrics and marks mobile preview reviewed", async () => {
    fetchStub.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/school/website/overview") && init?.method === "POST") {
        return Response.json({ data: { marked: true } });
      }
      if (url.includes("/api/v1/school/website/overview")) {
        return Response.json({
          data: {
            hasWebsite: true,
            websiteName: "Sunrise Academy Public Site",
            statusCode: "PUBLISHED",
            statusLabel: "Published",
            liveUrl: "https://sunrise.arclivo.test",
            templateName: "Classic Scholar",
            totalPages: 6,
            publishedPages: 5,
            draftPages: 1,
            mediaCount: 12,
            approvedMediaCount: 10,
            setupProgressPct: 85,
            seoProgressPct: 80,
            lastPublishedAt: "2026-12-20T00:00:00.000Z",
            setupChecklist: [{ id: "c1", label: "School Logo Uploaded", completed: true }],
          },
        });
      }
      if (url.includes("/api/v1/school/website/pages")) {
        return Response.json({ data: { pages: [{ id: "p1", title: "Home", slug: "/", status: "PUBLISHED" }] } });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    const view = renderScreen(<SchoolWebsiteScreen />);
    await waitFor(() => expect(view.getByText("Sunrise Academy Public Site")).toBeTruthy());
    expect(view.getByText("85%")).toBeTruthy();

    await act(async () => {
      fireEvent.click(view.getByRole("button", { name: "Mark preview reviewed" }));
    });
    await waitFor(() =>
      expect(
        fetchStub.mock.calls.some(([u, init]) => String(u).includes("/website/overview") && init?.method === "POST"),
      ).toBe(true),
    );
  });

  it("renders accurate actions per release lifecycle status and never shows Rollback on DRAFT", async () => {
    fetchStub.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/school/cms/events")) return Response.json({ data: [] });
      if (url.includes("/api/v1/school/cms/notices")) return Response.json({ data: [] });
      if (url.includes("/api/v1/school/website/releases")) {
        return Response.json({
          data: {
            website: { name: "Sunrise Site", publicationStatus: "PUBLISHED", publishedReleaseId: "rel-live" },
            releases: [
              { id: "rel-live", version: 4, label: "Live Release", status: "PUBLISHED" },
              { id: "rel-draft", version: 5, label: "Unapproved Draft", status: "DRAFT" },
              { id: "rel-review", version: 6, label: "Submitted For Review", status: "IN_REVIEW" },
              { id: "rel-approved", version: 7, label: "Approved Next", status: "APPROVED" },
              { id: "rel-hist", version: 3, label: "Old Release", status: "ARCHIVED" },
            ],
          },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    const view = renderScreen(<PrincipalWebsiteCmsScreen />);
    await act(async () => {
      fireEvent.click(view.getByText("Versions"));
    });
    await waitFor(() => expect(view.getByText(/v5 • Unapproved Draft/)).toBeTruthy());

    // Live badge, Draft badge (NOT Rollback!), Approve (for IN_REVIEW), Publish (for APPROVED), Rollback (ONLY 1 historical archived)
    expect(view.getByText("LIVE")).toBeTruthy();
    expect(view.getAllByText("DRAFT").length).toBeGreaterThanOrEqual(1);
    expect(view.getAllByRole("button", { name: "Approve" })).toHaveLength(1);
    expect(view.getAllByRole("button", { name: "Publish" })).toHaveLength(1);
    expect(view.getAllByRole("button", { name: "Rollback" })).toHaveLength(1);
  });
});
