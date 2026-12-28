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

const routerMock = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  canGoBack: () => true,
}));

const fetchStub = vi.hoisted(() => {
  const fn = vi.fn<typeof fetch>(async (input) => {
    throw new Error(`Unmocked fetch in Principal Parity test: ${String(input)}`);
  });
  vi.stubGlobal("fetch", fn);
  return fn;
});

vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children?: React.ReactNode }) =>
    React.createElement("div", null, children),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

vi.mock("expo-file-system/legacy", () => ({
  documentDirectory: "file:///tmp/",
  EncodingType: { UTF8: "utf8" },
  writeAsStringAsync: vi.fn(async () => {}),
}));

vi.mock("expo-sharing", () => ({
  isAvailableAsync: vi.fn(async () => false),
  shareAsync: vi.fn(async () => {}),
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
  Stack: Object.assign(({ children }: { children?: React.ReactNode }) => React.createElement("div", null, children), {
    Screen: () => null,
  }),
  Redirect: ({ href }: { href: string }) => React.createElement("div", { "data-href": href }),
  useLocalSearchParams: () => ({}),
  useRouter: () => routerMock,
}));

import { AppLocalizationProvider } from "@/localization/i18n";
import { evaluateMobileCapabilities } from "@/permissions/role-capabilities";
import { isRouteAuthorizedForSession } from "@/navigation/route-policy";
import { useAuthStore } from "@/stores/auth.store";
import { AppThemeProvider } from "@/theme/ThemeProvider";
import PrincipalDashboardScreen from "../app/(principal)/index";
import PrincipalMoreScreen from "../app/(principal)/more";
import PrincipalTasksScreen from "../app/(leadership)/principal/tasks";
import PrincipalSetupProgressScreen from "../app/(leadership)/principal/setup";
import PrincipalAnalyticsBiScreen from "../app/(leadership)/principal/analytics";
import { PrincipalReportsCenterScreen } from "../src/features/reports/PrincipalReportsCenterScreen";
import PrincipalAutomationScreen from "../app/(leadership)/principal/automation";
import PrincipalExamsCenterScreen from "../app/(leadership)/principal/exams-center";
import PrincipalWebsiteCmsScreen from "../app/(leadership)/principal/website-cms";
import PrincipalSchoolSettingsAndHelpScreen from "../app/(leadership)/principal/school-settings";

function makeRas003PrincipalBootstrap(): MobileBootstrapPayload {
  return {
    user: {
      id: "pr-ras-1",
      fullName: "Principal RAS003",
      email: "principal@ras003.test",
      initials: "PR",
      twoFactorVerified: true,
      requiresTwoFactor: false,
      sessionId: "sess-ras-1",
      sessionExpiresAt: new Date(Date.now() + 600_000).toISOString(),
    },
    school: {
      id: "34f4f510-d0de-4133-a7bc-60527bdeffd0",
      name: "Royal Academy School",
      shortName: "Royal Academy",
      code: "RAS003",
      slug: "royal-academy-school",
      status: "ACTIVE",
      logoUrl: null,
      accentColorHex: "#1E40AF",
      darkAccentColorHex: "#60A5FA",
      defaultLanguage: "en",
      timezone: "Asia/Kolkata",
      currency: "INR",
    },
    branch: {
      currentBranch: { id: "br-main", name: "Main Campus", code: "MAIN" },
      authorizedBranches: [
        { id: "br-main", name: "Main Campus", code: "MAIN" },
        { id: "br-north", name: "North Wing", code: "NORTH" },
      ],
      canSwitchBranch: true,
      canViewAllBranches: true,
    },
    academicSession: {
      currentSession: { id: "as-26", name: "2026-2027", isCurrent: true },
      availableSessions: [{ id: "as-26", name: "2026-2027", isCurrent: true }],
      isHistorical: false,
      isLocked: false,
    },
    workspaces: {
      schools: [],
      availableRoles: ["EMPLOYEE", "ADMIN"],
      roleKeys: ["PRINCIPAL", "SCHOOL_ADMIN"],
      roleNames: ["Principal"],
      operationalRoles: {
        librarian: false,
        transport: false,
        hostel: false,
        inventory: false,
        reception: false,
      },
      identities: {
        student: null,
        employee: { id: "emp-pr-1", employeeCode: "EMP-001", designation: "Principal", department: "Administration" },
        children: [],
      },
    },
    capabilities: {
      permissions: [
        "school.dashboard.view",
        "school.activity.view",
        "school.calendar.view",
        "school.tasks.view",
        "school.view",
        "settings.view",
        "branches.view",
        "school.search.use",
        "students.view",
        "students.update",
        "students.promote",
        "students.transfer",
        "students.approve_certificate",
        "students.reports.view",
        "admissions.view",
        "admissions.approve",
        "guardians.view",
        "employees.view",
        "teachers.view",
        "teachers.assign",
        "hr.view",
        "hr.reports.view",
        "hr.performance.view",
        "hr.performance.review",
        "hr.recruitment.view",
        "academic_sessions.view",
        "academics.view",
        "academics.reports",
        "academics.manage_classrooms",
        "classes.view",
        "classes.manage",
        "subjects.view",
        "subjects.manage",
        "curriculum.view",
        "curriculum.manage",
        "timetable.view",
        "timetable.generate",
        "timetable.publish",
        "timetable.manage_substitutions",
        "attendance.view",
        "attendance.approve",
        "attendance.correct",
        "attendance.finalize",
        "attendance.reopen",
        "attendance.manage_policies",
        "attendance.manage_shifts",
        "attendance.reports",
        "leave.view",
        "leave.approve",
        "examinations.view",
        "examinations.approve_results",
        "examinations.publish_results",
        "school.exams.view",
        "school.exams.marks.approve",
        "school.exams.results.approve",
        "school.exams.results.publish",
        "school.lms.view",
        "school.lms.lesson_plans.approve",
        "school.lms.courses.publish",
        "school.lms.discussions.moderate",
        "homework.view",
        "school.cms.view",
        "school.cms.content.approve",
        "school.cms.events.manage",
        "school.cms.notices.manage",
        "school.website.view",
        "school.website.view_analytics",
        "school.website.view_versions",
        "school.website.publish",
        "school.website.rollback",
        "school.communication.view",
        "school.communication.inbox.view",
        "school.communication.send",
        "school.announcements.create",
        "school.automation.view",
        "school.automation.activate",
        "school.automation.pause",
        "school.analytics.view",
        "school.analytics.insights.manage",
        "school.analytics.targets.manage",
        "school.dashboards.view",
        "school.dashboards.create",
        "school.dashboards.publish",
        "school.reports.view",
        "school.reports.create",
        "school.reports.execute",
        "school.reports.export",
        "school.support.view_school",
        "school.workspace.switch_branch",
      ],
      enabledFeatures: [
        "admissions",
        "advanced-reports",
        "attendance",
        "automation",
        "examinations",
        "fees",
        "homework",
        "hostel",
        "inventory",
        "library",
        "mobile-app",
        "multi-branch-management",
        "payroll",
        "student-management",
        "teacher-management",
        "timetable",
        "transport",
        "website-builder",
      ],
      mobilePolicy: {
        biometricLockAllowed: true,
        offlineDraftsEnabled: true,
        lowBandwidthDefault: false,
        pushNotificationsEnabled: true,
      },
    },
    unreadNotificationCount: 0,
  } as MobileBootstrapPayload;
}

let mountedRoot: ReturnType<typeof createRoot> | null = null;
let mountedContainer: HTMLElement | null = null;

function renderWithProviders(element: React.ReactElement, lang: "en" | "hi" = "en") {
  mountedContainer = document.createElement("div");
  document.body.appendChild(mountedContainer);
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0 }, mutations: { retry: false } },
  });
  mountedRoot = createRoot(mountedContainer);
  act(() => {
    mountedRoot!.render(
      React.createElement(
        QueryClientProvider,
        { client: qc },
        React.createElement(
          AppThemeProvider,
          null,
          React.createElement(AppLocalizationProvider, { userLanguage: lang, children: element }),
        ),
      ),
    );
  });
  return { ...getQueriesForElement(mountedContainer), container: mountedContainer };
}

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.getState().resetAll();
  useAuthStore.getState().setAccessToken("tok-pr");
  useAuthStore.getState().setSelectedSchool({
    id: "34f4f510-d0de-4133-a7bc-60527bdeffd0",
    name: "Royal Academy School",
    code: "RAS003",
    slug: "royal-academy-school",
  } as never);
  useAuthStore.getState().setBootstrap(makeRas003PrincipalBootstrap());
  useAuthStore.getState().setActiveRole("ADMIN");
});

afterEach(() => {
  if (mountedRoot) {
    act(() => mountedRoot!.unmount());
    mountedRoot = null;
  }
  if (mountedContainer?.parentNode) {
    mountedContainer.parentNode.removeChild(mountedContainer);
    mountedContainer = null;
  }
});

describe("Principal Native Android Parity Suite (RAS003)", () => {
  it("computes full Principal capabilities and gates all 16 new /(leadership)/principal/* routes strictly", () => {
    const principal = makeRas003PrincipalBootstrap();
    const caps = evaluateMobileCapabilities(principal);
    expect(caps.canViewTasks).toBe(true);
    expect(caps.canViewSetup).toBe(true);
    expect(caps.canViewCurriculum).toBe(true);
    expect(caps.canManageClassrooms).toBe(true);
    expect(caps.canViewAutomation).toBe(true);
    expect(caps.canManageAutomation).toBe(true);
    expect(caps.canViewAnalytics).toBe(true);
    expect(caps.canManageAnalyticsDashboards).toBe(true);
    expect(caps.canCreateReports).toBe(true);
    expect(caps.canViewWebsite).toBe(true);
    expect(caps.canPublishWebsite).toBe(true);

    const newRoutes = [
      "/(leadership)/principal/tasks",
      "/(leadership)/principal/setup",
      "/(leadership)/principal/analytics",
      "/(leadership)/principal/transfers",
      "/(leadership)/principal/student-reports",
      "/(leadership)/principal/attendance-ops",
      "/(leadership)/principal/hr-org",
      "/(leadership)/principal/hr-performance",
      "/(leadership)/principal/hr-teachers",
      "/(leadership)/principal/academics-extended",
      "/(leadership)/principal/lms",
      "/(leadership)/principal/exams-center",
      "/(leadership)/principal/communication",
      "/(leadership)/principal/automation",
      "/(leadership)/principal/website-cms",
      "/(leadership)/principal/school-settings",
    ];
    for (const r of newRoutes) {
      expect(isRouteAuthorizedForSession(r, principal, "ADMIN")).toBe(true);
    }

    const teacherOnly: MobileBootstrapPayload = {
      ...principal,
      workspaces: {
        ...principal.workspaces,
        availableRoles: ["TEACHER"],
        roleKeys: ["TEACHER"],
        roleNames: ["Teacher"],
      },
      capabilities: {
        permissions: ["homework.view", "attendance.view"],
        enabledFeatures: principal.capabilities.enabledFeatures,
        mobilePolicy: principal.capabilities.mobilePolicy,
      },
    };
    for (const r of newRoutes) {
      expect(isRouteAuthorizedForSession(r, teacherOnly, "TEACHER")).toBe(false);
    }

    const limitedAdmin: MobileBootstrapPayload = {
      ...principal,
      capabilities: {
        permissions: ["school.dashboard.view"],
        enabledFeatures: [],
        mobilePolicy: principal.capabilities.mobilePolicy,
      },
    };
    expect(isRouteAuthorizedForSession("/(leadership)/principal/automation", limitedAdmin, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(leadership)/principal/website-cms", limitedAdmin, "ADMIN")).toBe(false);
  });

  it("renders interactive Principal Dashboard drilldowns and filters Principal More directory", async () => {
    fetchStub.mockImplementation(async () =>
      Response.json({
        data: {
          attendanceSummary: { studentAttendance: { presentCount: 300, totalRecords: 320, percentage: { status: "AVAILABLE", percentage: 93.75 } } },
          scheduledClassesToday: 12,
          absentTeachersCount: 1,
          uncoveredSlotsCount: 1,
          absentTeachers: [],
          upcomingExams: [],
          upcomingEventsCount: 2,
          homeworkCount: 8,
          pendingLessonPlansCount: 2,
          workloadSummary: { teacherCount: 24, overloadedTeachers: 0 },
          pendingApprovalsCount: 3,
          pendingApprovals: [],
          announcements: [],
        },
      }),
    );

    const dash = renderWithProviders(React.createElement(PrincipalDashboardScreen));
    await waitFor(() => expect(dash.getByText("93.75%")).toBeTruthy());
    await act(async () => {
      fireEvent.click(dash.getByText("My Tasks"));
    });
    expect(routerMock.push).toHaveBeenCalledWith("/(leadership)/principal/tasks");

    const more = renderWithProviders(React.createElement(PrincipalMoreScreen));
    expect(more.getByText("Automation")).toBeTruthy();
    expect(more.getByText("Exams Control Center")).toBeTruthy();
    await act(async () => {
      fireEvent.change(
        more.getByPlaceholderText("Search Principal modules (exams, LMS, HR, automation, BI...)"),
        { target: { value: "Website" } },
      );
    });
    expect(more.getByText("Website & CMS")).toBeTruthy();
    expect(more.queryByText("Automation")).toBeNull();
  });

  it("renders Tasks, Setup, Analytics, Automation, Website CMS, Settings & native Reports Center cleanly", async () => {
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith("/tasks")) {
        return Response.json({
          data: {
            items: [{ id: "t1", category: "ADMISSIONS", title: "Review admission #41", description: "Grade 5", priority: "HIGH", actionHref: "/portal/admissions", actionLabel: "Review" }],
            plannedWorkflows: [],
          },
        });
      }
      if (url.pathname.endsWith("/setup")) {
        return Response.json({
          data: {
            completionPercentage: 85,
            completedCount: 6,
            totalCount: 7,
            currentSteps: [{ key: "profile", label: "School profile completed", href: "/portal/settings/school", required: true, completed: true }],
          },
        });
      }
      if (url.pathname.endsWith("/analytics/metrics")) {
        return Response.json({ data: { metrics: [{ key: "att", label: "Attendance Rate", value: 94, unit: "%" }] } });
      }
      if (url.pathname.endsWith("/reports")) {
        return Response.json({ data: { reports: [{ id: "rep-1", name: "Student Strength", category: "STUDENTS_ADMISSIONS" }] } });
      }
      if (url.pathname.endsWith("/reports/templates")) {
        return Response.json({ data: { builtIn: [{ templateCode: "STU_ATT", name: "Attendance Matrix", category: "ACADEMICS_ATTENDANCE" }] } });
      }
      if (url.pathname.endsWith("/automation/analytics")) {
        return Response.json({ data: { totalExecutions: 12, successRate: 100 } });
      }
      if (url.pathname.endsWith("/automation/workflows")) {
        return Response.json({ data: { workflows: [{ id: "wf-1", name: "Absent Alert SMS", status: "ACTIVE", triggerType: "EVENT" }] } });
      }
      if (url.pathname.endsWith("/examinations/controller")) {
        return Response.json({ data: { examinations: [{ id: "ex-1", code: "ANNUAL-26", name: "Annual Exam 2026", status: "SCHEDULED", _count: { candidates: 120, schedules: 8, admitCards: 120 } }] } });
      }
      if (url.pathname.endsWith("/cms/events")) return Response.json({ data: [{ id: "ev-1", title: "Annual Day", startDate: "2026-12-20", status: "PUBLISHED" }] });
      if (url.pathname.endsWith("/cms/notices")) return Response.json({ data: [{ id: "nt-1", title: "Winter Break Notice", status: "PUBLISHED" }] });
      if (url.pathname.endsWith("/settings/profile")) {
        return Response.json({
          data: {
            school: { name: "Royal Academy School", code: "RAS003", status: "ACTIVE" },
            profile: { educationBoard: "CBSE" },
            regional: { timezone: "Asia/Kolkata", locale: "en", currency: "INR" },
          },
        });
      }
      throw new Error(`Unhandled mock route: ${url.pathname}`);
    });

    const tasks = renderWithProviders(React.createElement(PrincipalTasksScreen));
    await waitFor(() => expect(tasks.getByText("Review admission #41")).toBeTruthy());

    const setup = renderWithProviders(React.createElement(PrincipalSetupProgressScreen));
    await waitFor(() => expect(setup.getByText("85%")).toBeTruthy());

    const analytics = renderWithProviders(React.createElement(PrincipalAnalyticsBiScreen));
    await waitFor(() => expect(analytics.getByText("Executive Metrics")).toBeTruthy());

    const reports = renderWithProviders(React.createElement(PrincipalReportsCenterScreen));
    await waitFor(() => expect(reports.getByText("Student Strength")).toBeTruthy());
    await act(async () => fireEvent.click(reports.getByText("Templates")));
    await waitFor(() => expect(reports.getByText("Attendance Matrix")).toBeTruthy());

    const auto = renderWithProviders(React.createElement(PrincipalAutomationScreen));
    await waitFor(() => expect(auto.getByText("Absent Alert SMS")).toBeTruthy());

    const exams = renderWithProviders(React.createElement(PrincipalExamsCenterScreen));
    await waitFor(() => expect(exams.getAllByText("Annual Exam 2026").length).toBeGreaterThan(0));

    const cms = renderWithProviders(React.createElement(PrincipalWebsiteCmsScreen));
    await waitFor(() => expect(cms.getByText("Winter Break Notice")).toBeTruthy());

    const hiSettings = renderWithProviders(React.createElement(PrincipalSchoolSettingsAndHelpScreen), "hi");
    await waitFor(() => expect(hiSettings.getByText("Royal Academy School")).toBeTruthy());
  });
});
