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
    throw new Error(`Unmocked fetch in Phase 23 test: ${String(input)}`);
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
import {
  getSchoolMinutesOfDay,
  getSchoolTodayIso,
} from "@/features/coordinator/coordinator-api";
import { useAuthStore } from "@/stores/auth.store";
import AcademicCoordinatorScheduleScreen from "../app/(academic-coordinator)/schedule";
import AcademicCoordinatorMoreScreen from "../app/(academic-coordinator)/more";

const roots: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];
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
  roots.push({ root, container });
  return { ...getQueriesForElement(container), container };
}

function coordBootstrap(extraPerms: string[] = []): MobileBootstrapPayload {
  return {
    user: { id: "u-coord", fullName: "Dr. Anita Coordinator", email: "coord@school.test", initials: "AC" },
    school: { id: "school-1", name: "Sunrise Public School", code: "SPS-1", slug: "sunrise", status: "ACTIVE", defaultLanguage: "en", timezone: "Asia/Kolkata", currency: "INR" },
    branch: { currentBranch: { id: "br-1", name: "Main", code: "M" }, authorizedBranches: [{ id: "br-1", name: "Main", code: "M" }], canSwitchBranch: false, canViewAllBranches: false },
    academicSession: { currentSession: { id: "as-1", name: "2026-27", isCurrent: true }, availableSessions: [], isHistorical: false, isLocked: false },
    workspaces: {
      schools: [],
      availableRoles: ["ADMIN"],
      activeRole: "ADMIN",
      roleKeys: ["ACADEMIC_COORDINATOR"],
      roleNames: ["Academic Coordinator"],
      identities: { student: null, employee: { id: "emp-ac", employeeCode: "EMP-AC", isTeacher: false, isClassTeacher: false }, children: [] },
      operationalRoles: {},
    },
    capabilities: {
      enabledFeatures: ["academics", "timetable", "lms", "examinations", "attendance"],
      permissions: [
        "academics.view",
        "timetable.view",
        "school.calendar.view",
        "attendance.view",
        "attendance.reports",
        "school.tasks.view",
        ...extraPerms,
      ],
      schoolWidePermissions: [],
    },
  } as unknown as MobileBootstrapPayload;
}

beforeEach(() => {
  fetchStub.mockReset();
  useAuthStore.getState().resetAll();
  useAuthStore.getState().setAccessToken("tok-coord");
});

afterEach(() => {
  while (roots.length > 0) {
    const r = roots.pop()!;
    act(() => r.root.unmount());
    r.container.remove();
  }
});

describe("Phase 23 Academic Coordinator Timezone & Navigation Parity", () => {
  it("computes school-timezone todayIso and minutesOfDay across UTC midnight boundaries", () => {
    const utcNight = new Date("2026-12-24T20:00:00.000Z"); // 2026-12-25 01:30 in Asia/Kolkata (+05:30)
    expect(getSchoolTodayIso("Asia/Kolkata", utcNight)).toBe("2026-12-25");
    expect(getSchoolMinutesOfDay("Asia/Kolkata", utcNight)).toBe(90);

    expect(getSchoolTodayIso("America/New_York", utcNight)).toBe("2026-12-24");
  });

  it("queries daily timetable using school timezone date instead of UTC", async () => {
    useAuthStore.getState().setBootstrap(coordBootstrap());
    const expectedToday = getSchoolTodayIso("Asia/Kolkata");
    fetchStub.mockResolvedValue(Response.json({ data: { dateIso: expectedToday, slots: [] } }));

    renderScreen(<AcademicCoordinatorScheduleScreen />);
    await waitFor(() =>
      expect(
        fetchStub.mock.calls.some(([u]) =>
          String(u).includes(`/api/v1/school/timetables/daily?date=${expectedToday}`),
        ),
      ).toBe(true),
    );
  });

  it("surfaces Attendance, Leave Approvals, and Tasks in More when authorized in EN and HI", () => {
    // With leave.approve + attendance.view + school.tasks.view
    useAuthStore.getState().setBootstrap(coordBootstrap(["leave.view", "leave.approve"]));
    const enView = renderScreen(<AcademicCoordinatorMoreScreen />, "en");
    expect(enView.getByText("Attendance")).toBeTruthy();
    expect(enView.getByText("Approvals")).toBeTruthy();
    expect(enView.getByText("Tasks")).toBeTruthy();

    const hiView = renderScreen(<AcademicCoordinatorMoreScreen />, "hi");
    expect(hiView.getByText("उपस्थिति")).toBeTruthy();
    expect(hiView.getByText("स्वीकृतियाँ")).toBeTruthy();
    expect(hiView.getByText("कार्य")).toBeTruthy();

    // Without attendance/leave/lesson-plan approval permissions -> Attendance & Approvals are omitted cleanly
    useAuthStore.getState().setBootstrap({
      ...coordBootstrap([]),
      capabilities: {
        enabledFeatures: ["academics", "timetable"],
        permissions: ["academics.view", "timetable.view", "school.tasks.view"],
        schoolWidePermissions: [],
        mobilePolicy: { biometricLockAllowed: false, offlineDraftsEnabled: false, lowBandwidthDefault: false, pushNotificationsEnabled: true },
      },
    } as unknown as MobileBootstrapPayload);
    const restricted = renderScreen(<AcademicCoordinatorMoreScreen />, "en");
    expect(restricted.getByText("Tasks")).toBeTruthy();
    expect(restricted.queryByText("Attendance")).toBeNull();
    expect(restricted.queryByText("Approvals")).toBeNull();
  });
});
