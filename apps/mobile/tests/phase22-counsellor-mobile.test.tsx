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
    throw new Error(`Unmocked fetch in Phase 22 mobile test: ${String(input)}`);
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
import AdmissionEnquiriesScreen from "../app/(leadership)/admissions/enquiries";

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
  useAuthStore.getState().setBootstrap({
    user: { id: "u-adm", fullName: "Admission Staff", email: "adm@school.test", initials: "AS" },
    school: { id: "school-1", name: "Sunrise", code: "S1", slug: "sunrise", status: "ACTIVE", defaultLanguage: "en", timezone: "Asia/Kolkata", currency: "INR" },
    branch: { currentBranch: { id: "br-1", name: "Main", code: "M" }, authorizedBranches: [{ id: "br-1", name: "Main", code: "M" }], canSwitchBranch: false, canViewAllBranches: true },
    academicSession: { currentSession: { id: "as-1", name: "2026-27", isCurrent: true }, availableSessions: [], isHistorical: false, isLocked: false },
    workspaces: { schools: [], availableRoles: ["ADMISSION_MANAGER"], activeRole: "ADMISSION_MANAGER", roleKeys: ["ADMISSION_MANAGER"], roleNames: ["Admission Manager"], identities: { student: null, employee: null, children: [] }, operationalRoles: {} },
    capabilities: { enabledFeatures: ["admissions"], permissions: ["school.admission_enquiries.view", "school.admission_enquiries.manage"], schoolWidePermissions: [] },
  } as unknown as MobileBootstrapPayload);
});

afterEach(() => {
  while (roots.length > 0) {
    const r = roots.pop()!;
    act(() => r.root.unmount());
    r.container.remove();
  }
});

describe("Phase 22 Mobile Admission Enquiry Counselling Follow-Up Notes", () => {
  it("opens Follow-Up sheet, allows closing with followUpNotes, and sends PATCH payload", async () => {
    fetchStub.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/school/cms/admission-enquiries") && (!init?.method || init.method === "GET")) {
        return Response.json({
          data: [
            {
              id: "enq-1",
              reference_code: "ENQ-2026-01",
              guardian_name: "Kavita Nair",
              phone: "+919800001122",
              interested_class: "Grade 7",
              status: "CONTACTED",
              follow_up_notes: "Initial call completed",
            },
          ],
        });
      }
      if (url.includes("/api/v1/school/cms/admission-enquiries") && init?.method === "PATCH") {
        return Response.json({ data: { id: "enq-1", status: "CLOSED" } });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    const view = renderScreen(<AdmissionEnquiriesScreen />);
    await waitFor(() => expect(view.getByText("Kavita Nair · Grade 7")).toBeTruthy());

    await act(async () => {
      fireEvent.click(view.getByText("Kavita Nair · Grade 7"));
    });

    await waitFor(() => expect(view.getByText("Save Follow-Up")).toBeTruthy());

    const notesInput = view.getByLabelText("Follow-up Notes");
    const closedChips = view.getAllByText("CLOSED");
    await act(async () => {
      fireEvent.change(notesInput, { target: { value: "Guardian enrolled elsewhere; closing enquiry" } });
      fireEvent.click(closedChips[closedChips.length - 1]!);
    });
    await act(async () => {
      fireEvent.click(view.getByRole("button", { name: "Save Follow-Up" }));
    });

    await waitFor(() =>
      expect(
        fetchStub.mock.calls.some(
          ([u, init]) =>
            String(u).includes("/api/v1/school/cms/admission-enquiries") &&
            init?.method === "PATCH" &&
            String(init?.body).includes("Guardian enrolled elsewhere; closing enquiry") &&
            String(init?.body).includes("CLOSED"),
        ),
      ).toBe(true),
    );
  });
});
