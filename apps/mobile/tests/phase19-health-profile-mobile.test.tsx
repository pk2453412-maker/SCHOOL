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
    throw new Error(`Unmocked fetch in Phase 19 mobile test: ${String(input)}`);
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
  useLocalSearchParams: () => ({ id: "stu-m1" }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), canGoBack: () => true }),
}));

import { AppLocalizationProvider } from "@/localization/i18n";
import { AppThemeProvider } from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";
import StudentDetailScreen from "../app/(leadership)/students/[id]";

function makeAdminBootstrap(perms: string[]): MobileBootstrapPayload {
  return {
    user: { id: "u-admin", fullName: "Principal User", email: "principal@school.test", initials: "PU" },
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
      currentBranch: { id: "br-1", name: "Main Campus", code: "MAIN" },
      authorizedBranches: [{ id: "br-1", name: "Main Campus", code: "MAIN" }],
      canSwitchBranch: false,
      canViewAllBranches: true,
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
      roleKeys: ["SCHOOL_ADMIN"],
      roleNames: ["School Admin"],
      identities: { student: null, employee: null, children: [] },
      operationalRoles: { librarian: false, transport: false, hostel: false, inventory: false, reception: false },
    },
    capabilities: {
      enabledFeatures: ["student-management"],
      permissions: perms,
      schoolWidePermissions: perms,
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
  useAuthStore.getState().setAccessToken("tok-adm");
  useAuthStore.getState().setBootstrap(makeAdminBootstrap(["students.view", "students.view_sensitive", "guardians.view"]));
});

afterEach(() => {
  while (roots.length > 0) {
    const r = roots.pop()!;
    act(() => r.root.unmount());
    r.container.remove();
  }
});

describe("Phase 19 Mobile Authorized Student Health & Emergency View", () => {
  it("renders medical alert, allergy badges, and emergency contacts when authorized", async () => {
    fetchStub.mockResolvedValue(
      Response.json({
        data: {
          student: {
            id: "stu-m1",
            admission_number: "ADM-701",
            preferred_display_name: "Kabir Sharma",
            gender: "MALE",
            date_of_birth: "2013-08-20",
            admission_date: "2022-04-01",
            status: "ACTIVE",
          },
          profile: {
            blood_group: "B+",
            medical_alert_summary: "EpiPen in school clinic",
            allergies_summary: "Tree nuts",
            dietary_notes: "Vegetarian, nut-free",
          },
          emergencyContacts: [
            { id: "ec-1", contact_name: "Anil Sharma", relationship: "Father", phone: "+910000000002", priority: 1 },
          ],
          enrollments: [{ id: "e-1", class_name: "Grade 7", section_name: "A", status: "ACTIVE" }],
          guardians: [],
          idCards: [],
          certificates: [],
          documents: [],
        },
      }),
    );

    const view = renderScreen(<StudentDetailScreen />);
    await waitFor(() => expect(view.getByText("EpiPen in school clinic")).toBeTruthy());
    expect(view.getByText("ALERT")).toBeTruthy();
    expect(view.getByText("Tree nuts")).toBeTruthy();
    expect(view.getByText("ALLERGY")).toBeTruthy();
    expect(view.getByText("B+")).toBeTruthy();
    expect(view.getByText("Anil Sharma (Father)")).toBeTruthy();
  });

  it("renders no medical alerts or emergency contacts when backend withholds them", async () => {
    fetchStub.mockResolvedValue(
      Response.json({
        data: {
          student: {
            id: "stu-m1",
            admission_number: "ADM-701",
            preferred_display_name: "Kabir Sharma",
            status: "ACTIVE",
          },
          profile: {
            blood_group: null,
            medical_alert_summary: null,
            allergies_summary: null,
            dietary_notes: null,
          },
          emergencyContacts: [],
          enrollments: [],
          guardians: [],
          idCards: [],
          certificates: [],
          documents: [],
        },
      }),
    );

    const view = renderScreen(<StudentDetailScreen />);
    await waitFor(() => expect(view.getByText("Kabir Sharma")).toBeTruthy());
    expect(view.queryByText("Medical Alert")).toBeNull();
    expect(view.queryByText("Allergies")).toBeNull();
    expect(view.queryByText("Emergency Contacts")).toBeNull();
  });
});
