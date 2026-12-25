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
    throw new Error(`Unmocked fetch in Phase 18 test: ${String(input)}`);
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
  useLocalSearchParams: () => ({ mode: "SCAN" }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), canGoBack: () => true }),
}));

import { AppLocalizationProvider } from "@/localization/i18n";
import { AppThemeProvider } from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";
import ReceptionistVisitorsScreen from "../app/(receptionist)/visitors";
import ReceptionistPickupReleasesScreen from "../app/(receptionist)/pickup-releases";

function makeGuardBootstrap(): MobileBootstrapPayload {
  return {
    user: { id: "guard-u1", fullName: "Karan Gatekeeper", email: "gate@school.test", initials: "KG" },
    school: {
      id: "school-1",
      name: "Sunrise Public School",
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
      currentBranch: { id: "br-1", name: "Main Gate", code: "MAIN" },
      authorizedBranches: [{ id: "br-1", name: "Main Gate", code: "MAIN" }],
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
      roleKeys: ["FRONT_OFFICE_STAFF"],
      roleNames: ["Front Office Staff"],
      identities: { student: null, employee: null, children: [] },
      operationalRoles: { librarian: false, transport: false, hostel: false, inventory: false, reception: true },
    },
    capabilities: {
      enabledFeatures: ["visitors"],
      permissions: ["visitors.view", "visitors.create", "visitors.update"],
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
  useAuthStore.getState().setAccessToken("tok-guard");
  useAuthStore.getState().setBootstrap(makeGuardBootstrap());
});

afterEach(() => {
  while (roots.length > 0) {
    const r = roots.pop()!;
    act(() => r.root.unmount());
    r.container.remove();
  }
});

describe("Phase 18 Security Guard Mobile Pass Scan & Gate Pass Verification", () => {
  it("routes GATEPASS: prefix scan to GATE_PASS and differentiates Not Found / Checked Out / Revoked", async () => {
    fetchStub.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("dashboards/receptionist")) {
        return Response.json({
          data: { visitors: [], hosts: [], appointments: [], pickupReleases: [], lostFound: [], hostelGatePasses: [] },
        });
      }
      if (url.includes("/qr/verify") && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as { rawContent: string; expectedKind: string };
        if (body.rawContent === "VISITOR:missing") {
          return Response.json({ data: { kind: "VISITOR_PASS", verified: false, record: null } });
        }
        if (body.rawContent === "VISITOR:out-1") {
          return Response.json({
            data: {
              kind: "VISITOR_PASS",
              verified: false,
              record: { visitorId: "v-1", visitorName: "Ravi", status: "CHECKED_OUT", purpose: "Vendor" },
            },
          });
        }
        if (body.rawContent === "GATEPASS:GP-100" && body.expectedKind === "GATE_PASS") {
          return Response.json({
            data: {
              kind: "GATE_PASS",
              verified: false,
              requiresStaffIdentityCheck: true,
              notice: "Gate pass held: guardian authorization revoked.",
              record: {
                passId: "gp-100",
                passNumber: "GP-100",
                studentName: "Rohan Mehta",
                pickupPersonName: "Suresh Mehta",
                guardianAuthorizationValid: false,
                status: "APPROVED",
                validUntil: "2026-12-25T16:00:00.000Z",
              },
            },
          });
        }
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    const view = renderScreen(<ReceptionistVisitorsScreen />);
    const tokenInput = await view.findByPlaceholderText("VISITOR:<uuid> or UUID token");

    await act(async () => {
      fireEvent.change(tokenInput, { target: { value: "VISITOR:missing" } });
    });
    await act(async () => {
      fireEvent.click(view.getByText("Verify Pass"));
    });
    await waitFor(() => expect(view.getByText("Not Found")).toBeTruthy());

    await act(async () => {
      fireEvent.change(tokenInput, { target: { value: "VISITOR:out-1" } });
    });
    await act(async () => {
      fireEvent.click(view.getByText("Verify Pass"));
    });
    await waitFor(() => expect(view.getByText("Checked Out")).toBeTruthy());

    await act(async () => {
      fireEvent.change(tokenInput, { target: { value: "GATEPASS:GP-100" } });
    });
    await act(async () => {
      fireEvent.click(view.getByText("Verify Pass"));
    });
    await waitFor(() => expect(view.getByText("Rohan Mehta · #GP-100")).toBeTruthy());
    expect(view.getByText("Authorization Revoked")).toBeTruthy();
  });

  it("labels expired hostel gate passes accurately and opens read-only detail sheet", async () => {
    fetchStub.mockResolvedValue(
      Response.json({
        data: {
          pickupReleases: [],
          hostelGatePasses: [
            {
              id: "gp-exp",
              passNumber: "GP-EXP-01",
              studentName: "Devika Nair",
              admissionNumber: "ADM-309",
              hostelName: "Girls Hostel A",
              pickupPersonName: "Priya Nair",
              purpose: "Home Leave",
              status: "APPROVED",
              validUntil: new Date(Date.now() - 3600_000).toISOString(),
            },
          ],
        },
      }),
    );

    const view = renderScreen(<ReceptionistPickupReleasesScreen />);
    await waitFor(() => expect(view.getByText("Devika Nair · #GP-EXP-01")).toBeTruthy());
    expect(view.getByText("Pass Expired")).toBeTruthy();

    await act(async () => {
      fireEvent.click(view.getByText("Devika Nair · #GP-EXP-01"));
    });
    await waitFor(() => expect(view.getByText("Hostel Gate Pass #GP-EXP-01")).toBeTruthy());
    expect(view.getByText(/Front-desk gate check is read-only/i)).toBeTruthy();
  });
});
