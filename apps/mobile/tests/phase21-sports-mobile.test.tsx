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
    throw new Error(`Unmocked fetch in Phase 21 mobile test: ${String(input)}`);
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
  useLocalSearchParams: () => ({ id: "stu-sp1" }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), canGoBack: () => true }),
}));

import { AppLocalizationProvider } from "@/localization/i18n";
import { AppThemeProvider } from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";
import LeadershipStudentDetailScreen from "../app/(leadership)/students/[id]";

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
    user: { id: "u-adm", fullName: "Admin", email: "adm@school.test", initials: "A" },
    school: { id: "school-1", name: "Sunrise", code: "S1", slug: "sunrise", status: "ACTIVE", defaultLanguage: "en", timezone: "Asia/Kolkata", currency: "INR" },
    branch: { currentBranch: { id: "br-1", name: "Main", code: "M" }, authorizedBranches: [{ id: "br-1", name: "Main", code: "M" }], canSwitchBranch: false, canViewAllBranches: true },
    academicSession: { currentSession: { id: "as-1", name: "2026-27", isCurrent: true }, availableSessions: [], isHistorical: false, isLocked: false },
    workspaces: { schools: [], availableRoles: ["ADMIN"], activeRole: "ADMIN", roleKeys: ["SCHOOL_ADMIN"], roleNames: ["School Admin"], identities: { student: null, employee: null, children: [] }, operationalRoles: {} },
    capabilities: { enabledFeatures: ["student-management"], permissions: ["students.view", "students.issue_certificate"], schoolWidePermissions: [] },
  } as unknown as MobileBootstrapPayload);
});

afterEach(() => {
  while (roots.length > 0) {
    const r = roots.pop()!;
    act(() => r.root.unmount());
    r.container.remove();
  }
});

describe("Phase 21 Mobile Sports Achievement Certificate Parity", () => {
  it("lists SPORTS_ACHIEVEMENT in certificate drafting options and displays issued sports certificate", async () => {
    fetchStub.mockResolvedValue(
      Response.json({
        data: {
          student: { id: "stu-sp1", admission_number: "ADM-801", preferred_display_name: "Arjun Verma", status: "ACTIVE" },
          profile: null,
          enrollments: [],
          guardians: [],
          idCards: [],
          certificates: [
            { id: "c-sp1", certificate_type: "SPORTS_ACHIEVEMENT", certificate_number: "CERT-2026-0001", status: "ISSUED" },
          ],
          documents: [],
        },
      }),
    );

    const view = renderScreen(<LeadershipStudentDetailScreen />);
    await waitFor(() => expect(view.getByText("SPORTS_ACHIEVEMENT")).toBeTruthy());
    expect(view.getByText("CERT-2026-0001")).toBeTruthy();

    await act(async () => {
      fireEvent.click(view.getByText("Issue Certificate"));
    });
    await waitFor(() => expect(view.getByText("SPORTS ACHIEVEMENT")).toBeTruthy());
  });
});
