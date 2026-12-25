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
    throw new Error(`Unmocked fetch in teacher test: ${String(input)}`);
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
  Tabs: Object.assign(
    ({ children }: { children?: React.ReactNode }) => React.createElement("div", null, children),
    {
      Screen: ({ name, options }: { name: string; options?: { title?: string; href?: string | null } }) =>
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
import { validateMarkInput } from "@/features/academics/marks-validation";
import { useAuthStore } from "@/stores/auth.store";
import { AppThemeProvider } from "@/theme/ThemeProvider";
import TeacherTabsLayout from "../app/(teacher)/_layout";
import TeacherHomeScreen from "../app/(teacher)/index";
import TeacherAttendanceScreen from "../app/(teacher)/attendance";

function makeTeacherBootstrap(isClassTeacher: boolean): MobileBootstrapPayload {
  return {
    user: {
      id: "teacher-user-1",
      fullName: "Priya Mehta",
      email: "teacher@sunrise-demo.local",
      initials: "PM",
      twoFactorVerified: false,
      requiresTwoFactor: false,
      sessionId: "sess-t-1",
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
      availableRoles: ["TEACHER", "EMPLOYEE"],
      operationalRoles: { librarian: false, transport: false, hostel: false, inventory: false },
      identities: {
        student: null,
        employee: { id: "emp-1", employeeCode: "EMP-101", isTeacher: true, isClassTeacher },
        children: [],
      },
    },
    enabledFeatures: ["attendance", "lms", "examinations", "hr"],
    permissions: [],
    effectiveSchoolPermissions: [],
    platformPermissions: [],
    branding: {},
    appVersionPolicy: { minSupportedVersion: "1.0.0", recommendedVersion: "2.0.0", forceUpdate: false },
    featureFlags: {},
  } as unknown as MobileBootstrapPayload;
}

const mountedRoots: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

function renderTeacher(node: React.ReactElement, language: "en" | "hi" = "en") {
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
});

afterEach(() => {
  while (mountedRoots.length > 0) {
    const item = mountedRoots.pop()!;
    act(() => item.root.unmount());
    item.container.remove();
  }
});

describe("Teacher mobile workspace (Phase 5)", () => {
  it("renders exactly five bottom tabs: Home, Classes, Attendance, Tasks, More", () => {
    useAuthStore.getState().setAccessToken("tok-teacher");
    useAuthStore.getState().setBootstrap(makeTeacherBootstrap(true));
    const tree = renderTeacher(<TeacherTabsLayout />);
    const visible = Array.from(tree.container.querySelectorAll("[data-tab-hidden='false']"));
    expect(visible.map((el) => el.getAttribute("data-tab-title"))).toEqual([
      "Home",
      "Classes",
      "Attendance",
      "Tasks",
      "More",
    ]);
  });

  it("renders Teacher Home dashboard with Class Teacher shortcut only when assigned", async () => {
    useAuthStore.getState().setAccessToken("tok-teacher");
    useAuthStore.getState().setBootstrap(makeTeacherBootstrap(false));

    fetchStub.mockImplementation(async () =>
      Response.json({
        data: {
          todayDate: "2026-12-19",
          isClassTeacher: false,
          currentPeriod: {
            id: "p-1",
            startTime: "09:00",
            endTime: "09:45",
            startMinute: 540,
            endMinute: 585,
            subjectName: "Physics",
            className: "Grade 9",
            sectionName: "A",
            roomCode: "LAB-1",
            isSubstitute: false,
          },
          nextPeriod: {
            id: "p-2",
            startTime: "10:00",
            endTime: "10:45",
            startMinute: 600,
            endMinute: 645,
            subjectName: "Biology",
            className: "Grade 8",
            sectionName: "B",
            roomCode: null,
            isSubstitute: false,
          },
          todayPeriods: [],
          assignedClasses: [],
          digitalClassroomsCount: 1,
          pendingAttendanceDrafts: 1,
          pendingHomeworkReviews: 3,
          pendingMarksCount: 2,
          upcomingExams: [{ id: "ex-1", name: "Term 2", status: "SCHEDULE_PUBLISHED", startDate: "2026-12-27" }],
          assignmentsCount: 4,
          lessonPlansCount: 2,
          meetingRequestsCount: 1,
          announcements: [],
        },
      }),
    );

    const tree = renderTeacher(<TeacherHomeScreen />);
    await waitFor(() => expect(tree.getByText(/Current Class: Physics/)).toBeTruthy());
    expect(tree.getByText(/Next Class: Biology/)).toBeTruthy();
    expect(tree.queryByText("Class Teacher Workspace")).toBeNull();
    expect(tree.getByText("Term 2")).toBeTruthy();
  });

  it("preserves APPROVED_LEAVE when applying Mark All Present", async () => {
    useAuthStore.getState().setAccessToken("tok-teacher");
    useAuthStore.getState().setBootstrap(makeTeacherBootstrap(true));

    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/mobile/dashboards/teacher")) {
        return Response.json({
          data: {
            todayDate: "2026-12-19",
            isClassTeacher: true,
            nextPeriod: null,
            todayPeriods: [],
            assignedClasses: [
              {
                id: "cls-1",
                branchId: "br-1",
                academicClassId: "ac-1",
                className: "Grade 5",
                sectionId: "sec-1",
                sectionName: "A",
                subjectId: "sub-1",
                subjectName: "Math",
              },
            ],
            digitalClassroomsCount: 1,
            pendingAttendanceDrafts: 0,
            pendingHomeworkReviews: 0,
            pendingMarksCount: 0,
            upcomingExams: [],
            assignmentsCount: 0,
            lessonPlansCount: 0,
            meetingRequestsCount: 0,
            announcements: [],
          },
        });
      }
      if (url.pathname.endsWith("/attendance/students")) {
        return Response.json({
          data: {
            session: { id: "att-1", submissionState: "DRAFT", version: 1 },
            roster: [
              {
                studentId: "s-1",
                studentEnrollmentId: "enr-1",
                studentName: "Aarav Sharma",
                admissionNumber: "SPS-101",
                status: "NOT_MARKED",
              },
              {
                studentId: "s-2",
                studentEnrollmentId: "enr-2",
                studentName: "Kabir Verma",
                admissionNumber: "SPS-102",
                status: "APPROVED_LEAVE",
              },
            ],
          },
        });
      }
      throw new Error(`Unexpected URL: ${url.pathname}`);
    });

    const tree = renderTeacher(<TeacherAttendanceScreen />);
    await waitFor(() => expect(tree.getByText("Aarav Sharma")).toBeTruthy());
    act(() => fireEvent.click(tree.getByText("Mark All Present")));

    expect(tree.getByLabelText("Aarav Sharma: Present").getAttribute("aria-selected")).toBe("true");
    expect(tree.getByLabelText("Kabir Verma: Approved Leave").getAttribute("aria-selected")).toBe("true");
  });

  it("validates marks entry strictly against max marks and rejects negative/overflow input", () => {
    expect(validateMarkInput("85", 100)).toEqual({ valid: true, value: 85 });
    expect(validateMarkInput("105", 100).valid).toBe(false);
    expect(validateMarkInput("-4", 100).valid).toBe(false);
    expect(validateMarkInput("abc", 100).valid).toBe(false);
  });
});
