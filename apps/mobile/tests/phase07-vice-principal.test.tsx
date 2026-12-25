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
    throw new Error(`Unmocked fetch in Phase 07 test: ${String(input)}`);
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
  Tabs: Object.assign(
    ({ children }: { children?: React.ReactNode }) => React.createElement("div", null, children),
    {
      Screen: ({
        name,
        options,
      }: {
        name: string;
        options?: { title?: string; href?: string | null };
      }) =>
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
import { homeRouteForRole } from "@/features/workspace/role-routes";
import {
  buildNeedsAttentionItems,
  classifyDailySlots,
  getVpLocalClockInTimezone,
  splitSubstituteCandidates,
} from "@/features/vice-principal/vp-api";
import { isRouteAuthorizedForSession } from "@/navigation/route-policy";
import { useAuthStore } from "@/stores/auth.store";
import { AppThemeProvider } from "@/theme/ThemeProvider";
import VicePrincipalLayout from "../app/(vice-principal)/_layout";
import VicePrincipalDashboardScreen from "../app/(vice-principal)/index";
import VicePrincipalOperationsScreen from "../app/(vice-principal)/operations";
import VicePrincipalSubstitutionsScreen from "../app/(vice-principal)/substitutions";
import VicePrincipalTeachersScreen from "../app/(vice-principal)/teachers";
import VicePrincipalExamsScreen from "../app/(vice-principal)/exams";
import VicePrincipalReportsScreen from "../app/(vice-principal)/reports";
import VicePrincipalMoreScreen from "../app/(vice-principal)/more";

function makeVpBootstrap(opts?: {
  withEmployee?: boolean;
  withTeacherRole?: boolean;
  extraPermissions?: string[];
  enabledFeatures?: string[];
}): MobileBootstrapPayload {
  return {
    user: {
      id: "vp-1",
      fullName: "Mr. Rajesh Vice Principal",
      email: "vp@sunrise-demo.local",
      initials: "RV",
      twoFactorVerified: true,
      requiresTwoFactor: false,
      sessionId: "sess-vp-1",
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
      accentColorHex: "#1E40AF",
      darkAccentColorHex: "#60A5FA",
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
      availableRoles: opts?.withTeacherRole ? ["ADMIN", "TEACHER"] : ["ADMIN"],
      roleKeys: ["VICE_PRINCIPAL"],
      roleNames: ["Vice Principal"],
      operationalRoles: {
        librarian: false,
        transport: false,
        hostel: false,
        inventory: false,
        reception: false,
      },
      identities: {
        student: null,
        employee: opts?.withEmployee
          ? { id: "emp-vp-1", employeeCode: "EMP-VP", isTeacher: Boolean(opts?.withTeacherRole), isClassTeacher: false }
          : null,
        children: [],
      },
    },
    capabilities: {
      permissions: [
        "school.dashboard.view",
        "school.calendar.view",
        "school.tasks.view",
        "school.search.use",
        "academic_sessions.view",
        "students.view",
        "teachers.view",
        "classes.view",
        "sections.view",
        "subjects.view",
        "timetable.view",
        "timetable.manage_substitutions",
        "academics.view",
        "academics.view_workload",
        "attendance.view",
        "attendance.correct",
        "attendance.approve",
        "leave.view",
        "leave.approve",
        "examinations.view",
        "results.view",
        "school.exams.view",
        "school.lms.view",
        "school.lms.lesson_plans.approve",
        "homework.view",
        "reports.view",
        ...(opts?.extraPermissions ?? []),
      ],
      enabledFeatures: opts?.enabledFeatures ?? [
        "student-management",
        "timetable",
        "attendance",
        "academics",
        "examinations",
        "lms",
        "mobile-app",
      ],
      mobilePolicy: { offlineDraftsEnabled: true, biometricLockAllowed: true },
    },
    unreadNotificationCount: 2,
  } as unknown as MobileBootstrapPayload;
}

const mountedRoots: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

function renderVp(
  node: React.ReactElement,
  opts: { language?: "en" | "hi"; preference?: "light" | "dark" } = {},
) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      <QueryClientProvider client={qc}>
        <AppThemeProvider preference={opts.preference ?? "light"}>
          <AppLocalizationProvider userLanguage={opts.language ?? "en"}>{node}</AppLocalizationProvider>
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
  useAuthStore.getState().setAccessToken("tok-vp");
  useAuthStore.getState().setBootstrap(makeVpBootstrap());
  useAuthStore.getState().setActiveRole("ADMIN");
});

afterEach(() => {
  while (mountedRoots.length > 0) {
    const item = mountedRoots.pop()!;
    act(() => item.root.unmount());
    item.container.remove();
  }
});

describe("Phase 07 — Complete Vice Principal Premium Mobile Workspace", () => {
  it("uses the school's local date and clock for daily operations", () => {
    expect(
      getVpLocalClockInTimezone("Asia/Kolkata", new Date("2026-06-01T20:00:00.000Z")),
    ).toEqual({ dateIso: "2026-06-02", minutesOfDay: 90 });
  });

  it("routes VICE_PRINCIPAL to /(vice-principal) and enforces strict role isolation", () => {
    const vp = makeVpBootstrap();
    expect(homeRouteForRole("ADMIN", vp)).toBe("/(vice-principal)");
    expect(isRouteAuthorizedForSession("/(vice-principal)", vp, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(vice-principal)/operations", vp, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(vice-principal)/substitutions", vp, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(vice-principal)/teachers", vp, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(vice-principal)/exams", vp, "ADMIN")).toBe(true);
    // Pure VICE_PRINCIPAL does NOT automatically get Principal, Admin, Owner, Branch, or HR departments!
    expect(isRouteAuthorizedForSession("/(principal)", vp, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(admin)", vp, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(owner)", vp, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(branch)", vp, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(vice-principal)/departments", vp, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(vice-principal)/reports", vp, "ADMIN")).toBe(false);

    const vpWithAcademicRep = makeVpBootstrap({ extraPermissions: ["academics.reports"] });
    expect(isRouteAuthorizedForSession("/(vice-principal)/reports", vpWithAcademicRep, "ADMIN")).toBe(true);

    // Teacher & Student denied /(vice-principal)
    const teacher = makeVpBootstrap();
    teacher.workspaces.availableRoles = ["TEACHER"];
    teacher.workspaces.roleKeys = ["TEACHER"];
    expect(isRouteAuthorizedForSession("/(vice-principal)", teacher, "TEACHER")).toBe(false);

    const student = makeVpBootstrap();
    student.workspaces.availableRoles = ["STUDENT"];
    student.workspaces.roleKeys = ["STUDENT"];
    expect(isRouteAuthorizedForSession("/(vice-principal)", student, "STUDENT")).toBe(false);
  });

  it("renders exactly 5 bottom tabs (Home, Operations, Academics, Approvals, More) in EN and HI", () => {
    const en = renderVp(<VicePrincipalLayout />, { language: "en" });
    expect(
      Array.from(en.container.querySelectorAll("[data-tab-hidden='false']")).map((el) =>
        el.getAttribute("data-tab-title"),
      ),
    ).toEqual(["Home", "Operations", "Academics", "Approvals", "More"]);
    expect(
      Array.from(en.container.querySelectorAll("[data-tab-hidden='true']")).map((el) =>
        el.getAttribute("data-tab-name"),
      ),
    ).toEqual(["substitutions", "teachers", "students", "syllabus", "exams", "departments", "reports"]);

    const hi = renderVp(<VicePrincipalLayout />, { language: "hi" });
    expect(
      Array.from(hi.container.querySelectorAll("[data-tab-hidden='false']")).map((el) =>
        el.getAttribute("data-tab-title"),
      ),
    ).toEqual(["होम", "संचालन", "शिक्षण", "स्वीकृतियाँ", "अधिक"]);
  });

  it("computes Needs Attention, period buckets & substitute conflict splits accurately", () => {
    const attention = buildNeedsAttentionItems(
      {
        dashboard: null,
        attendanceSummary: null,
        scheduledClassesToday: 10,
        absentTeachersCount: 2,
        uncoveredSlotsCount: 3,
        absentTeachers: [{ displayName: "Mr. Verma" }],
        upcomingExams: [{ id: "e1", name: "Unit Test 3", status: "SCHEDULED" }],
        upcomingEventsCount: 1,
        homeworkCount: 4,
        homeworkPendingGradingCount: 6,
        pendingLessonPlansCount: 2,
        workloadSummary: { teacherCount: 20, overloadedTeachers: 1 },
        pendingApprovalsCount: 5,
        pendingApprovals: [],
        announcements: [],
      },
      {
        canManageSubstitutes: true,
        canViewHomeworkPlans: true,
        canViewApprovals: true,
        canViewAcademics: true,
        canViewExams: true,
      },
    );
    expect(attention.map((i) => i.id)).toEqual([
      "uncovered-slots",
      "absent-teachers",
      "pending-lesson-plans",
      "homework-grading",
      "overloaded-teachers",
      "pending-approvals",
      "upcoming-exams",
    ]);

    const buckets = classifyDailySlots(
      [
        { id: "1", timetable_id: "t1", version_id: "v1", start_time: "08:00", end_time: "08:45", subject_name: "Math", class_name: "8", section_name: "A", teacher_name: "A" },
        { id: "2", timetable_id: "t1", version_id: "v1", start_time: "09:00", end_time: "09:45", subject_name: "Sci", class_name: "8", section_name: "A", teacher_name: "B" },
        { id: "3", timetable_id: "t1", version_id: "v1", start_time: "10:00", end_time: "10:45", subject_name: "Eng", class_name: "8", section_name: "A", teacher_name: "C" },
      ],
      9 * 60 + 15,
    );
    expect(buckets.completed).toHaveLength(1);
    expect(buckets.current).toHaveLength(1);
    expect(buckets.upcoming).toHaveLength(1);

    const split = splitSubstituteCandidates([
      { employeeId: "c1", displayName: "Ms. Free", subjectQualified: true },
      { employeeId: "c2", displayName: "Mr. Busy", rejectionReason: "Already teaching Grade 9" },
    ]);
    expect(split.eligible).toHaveLength(1);
    expect(split.unavailable).toHaveLength(1);
  });

  it("calls /dashboards/vice-principal, renders Current School Status & KPIs, and never shows fake zeros on error", async () => {
    let calledUrl = "";
    fetchStub.mockImplementationOnce(async (input) => {
      calledUrl = String(input);
      return Response.json({
        data: {
          timezone: "Asia/Kolkata",
          todayIso: "2027-01-12",
          currentTimeMinutes: 9 * 60 + 15,
          isWorkingDay: true,
          shifts: [{ id: "sh1", name: "Morning Shift", start_time: "08:00", end_time: "14:00" }],
          dashboard: null,
          attendanceSummary: {
            studentAttendance: { presentCount: 620, absentCount: 30, totalRecords: 650, percentage: { value: 95.3 } },
          },
          totalStudentsCount: 680,
          totalTeachersCount: 40,
          presentTeachersCount: 39,
          scheduledClassesToday: 24,
          activeSubstitutionsCount: 1,
          absentTeachersCount: 1,
          uncoveredSlotsCount: 2,
          absentTeachers: [{ displayName: "Ms. Kapoor", status: "ABSENT" }],
          dailySlots: [
            {
              id: "s1",
              timetable_id: "t1",
              version_id: "v1",
              start_time: "09:00",
              end_time: "09:45",
              subject_name: "Physics",
              class_name: "Grade 10",
              section_name: "A",
              teacher_name: "Dr. Sen",
              activeOverride: null,
            },
          ],
          upcomingExams: [{ id: "ex-1", name: "Pre-Board Math", status: "SCHEDULED", startDate: "2027-02-01" }],
          upcomingEventsCount: 3,
          homeworkCount: 8,
          homeworkPendingGradingCount: 5,
          pendingLessonPlansCount: 2,
          workloadSummary: { teacherCount: 35, overloadedTeachers: 0 },
          pendingApprovalsCount: 4,
          pendingApprovals: [],
          announcements: [],
        },
      });
    });

    const okTree = renderVp(<VicePrincipalDashboardScreen />);
    await waitFor(() => expect(okTree.getByText("95%")).toBeTruthy());
    expect(calledUrl).toContain("/api/v1/mobile/dashboards/vice-principal");
    expect(okTree.getByText("Current School Status")).toBeTruthy();
    expect(okTree.getByText("Working Day")).toBeTruthy();
    expect(okTree.getByText("Current Period: Physics")).toBeTruthy();
    expect(okTree.getByText("680")).toBeTruthy();
    expect(okTree.getByText("Needs Attention")).toBeTruthy();
    expect(okTree.getAllByText("2 uncovered period(s)").length).toBeGreaterThanOrEqual(2);
    expect(okTree.getAllByText("Ms. Kapoor").length).toBeGreaterThanOrEqual(2);
    expect(okTree.getByText("Pre-Board Math")).toBeTruthy();

    fetchStub.mockImplementationOnce(async () => new Response("Boom", { status: 500 }));
    const errTree = renderVp(<VicePrincipalDashboardScreen />);
    await waitFor(() => expect(errTree.queryByText("0%")).toBeNull());
    expect(errTree.queryByText("Academic Snapshot")).toBeNull();
  });

  it("supports substitute conflict display + confirmation modal before POST /timetables/daily", async () => {
    let postedBody: Record<string, unknown> | null = null;
    fetchStub.mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/timetables/daily") && init?.method === "POST") {
        postedBody = JSON.parse(String(init.body ?? "{}")) as Record<string, unknown>;
        return Response.json({ data: { overrideId: "ov-1", substituteAssignmentId: "sa-1", baseEntryPreserved: true } }, { status: 201 });
      }
      if (url.pathname.includes("/timetables/daily")) {
        return Response.json({
          data: {
            dateIso: new Date().toISOString().slice(0, 10),
            slots: [
              {
                id: "slot-1",
                timetable_id: "tt-1",
                version_id: "ver-1",
                start_time: "09:00",
                end_time: "09:45",
                subject_name: "Physics",
                class_name: "Grade 10",
                section_name: "A",
                teacher_name: "Mr. Verma",
                activeOverride: null,
              },
            ],
          },
        });
      }
      if (url.pathname.includes("/attendance/employees")) {
        return Response.json({
          data: { rows: [{ employeeId: "emp-v", displayName: "Mr. Verma", isTeacher: true, status: "ABSENT" }] },
        });
      }
      if (url.pathname.includes("/timetables/substitutes")) {
        return Response.json({
          data: [
            { employeeId: "emp-free", displayName: "Ms. Anita Rao", subjectQualified: true },
            { employeeId: "emp-busy", displayName: "Mr. Conflict", rejectionReason: "Overlaps Grade 8 B" },
          ],
        });
      }
      throw new Error(`Unexpected fetch: ${url.pathname}`);
    });

    const tree = renderVp(<VicePrincipalSubstitutionsScreen />);
    await waitFor(() => expect(tree.getByText("09:00–09:45 • Grade 10 A")).toBeTruthy());
    await act(async () => {
      fireEvent.click(tree.getByText("09:00–09:45 • Grade 10 A"));
    });
    await waitFor(() => expect(tree.getByText("Ms. Anita Rao")).toBeTruthy());
    expect(tree.getByText("Unavailable / Conflict")).toBeTruthy();
    expect(tree.getByText("Overlaps Grade 8 B")).toBeTruthy();

    await act(async () => {
      fireEvent.click(tree.getByRole("button", { name: "Assign" }));
    });
    // Must show confirmation dialog before mutating backend!
    await waitFor(() => expect(tree.getByText("Confirm Substitution")).toBeTruthy());
    expect(postedBody).toBeNull();

    await act(async () => {
      fireEvent.click(tree.getByRole("button", { name: "Confirm" }));
    });
    await waitFor(() => expect(postedBody).not.toBeNull());
    expect(postedBody).toMatchObject({
      timetableId: "tt-1",
      versionId: "ver-1",
      baseEntryId: "slot-1",
      overrideType: "SUBSTITUTE_TEACHER",
      substituteTeacherEmployeeId: "emp-free",
    });
  });

  it("loads teachers, invigilators, operational reports (without 403) and gates More + dark/Hindi cleanly", async () => {
    useAuthStore.getState().setBootstrap(
      makeVpBootstrap({
        extraPermissions: ["academics.reports", "attendance.reports", "school.lms.reports.view"],
      }),
    );
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname === "/api/v1/school/reports") {
        throw new Error("Should not call /api/v1/school/reports without school.reports.view!");
      }
      if (url.pathname === "/api/v1/school/teachers") {
        return Response.json({
          data: {
            items: [{ id: "t-1", employee_code: "T-01", display_name: "Ms. Meera Joshi", department_name: "Science", is_teacher: true, status: "ACTIVE" }],
            total: 1,
          },
        });
      }
      if (url.pathname.includes("/attendance/employees")) {
        return Response.json({ data: { rows: [{ employeeId: "t-1", status: "PRESENT" }] } });
      }
      if (url.pathname.includes("/attendance/dashboard")) {
        return Response.json({
          data: {
            studentAttendance: { presentCount: 300, totalRecords: 320 },
            staffAttendance: { presentCount: 28, totalRecords: 30 },
          },
        });
      }
      if (url.pathname.includes("/academics/reports")) {
        return Response.json({
          data: {
            reportKey: "class_strength",
            rowCount: 1,
            rows: [{ class_code: "10", class_name: "Grade 10", section_code: "A", capacity: 40 }],
          },
        });
      }
      if (url.pathname.includes("/lms/analytics")) {
        return Response.json({
          data: { analytics: { cohort: { pendingGradingCount: 3, gradedCount: 12 }, syllabusChaptersTracked: 9 } },
        });
      }
      if (url.pathname.includes("/academics/workload")) {
        return Response.json({
          data: [{ employeeId: "t-1", displayName: "Ms. Meera Joshi", scheduledWeeklyPeriods: 22, preferredMaxWeeklyPeriods: 24, exceedsPreferredLimit: false, exceedsContractualLimit: false, exceedsDailyLimit: false }],
        });
      }
      if (url.pathname.includes("/timetables/daily")) {
        return Response.json({ data: { slots: [] } });
      }
      if (url.pathname.includes("/examinations/invigilators")) {
        return Response.json({
          data: {
            invigilators: [{ id: "inv-1", employeeName: "Ms. Meera Joshi", examName: "Final Exam", roomCode: "R-104", role: "CHIEF" }],
          },
        });
      }
      if (url.pathname.includes("/examinations")) {
        return Response.json({
          data: { examinations: [{ id: "ex-1", name: "Final Exam", status: "SCHEDULED", startDate: "2027-03-01" }] },
        });
      }
      throw new Error(`Unexpected fetch: ${url.pathname}`);
    });

    const tTree = renderVp(<VicePrincipalTeachersScreen />);
    await waitFor(() => expect(tTree.getByText("Ms. Meera Joshi")).toBeTruthy());
    await act(async () => {
      fireEvent.click(tTree.getByText("Ms. Meera Joshi"));
    });
    await waitFor(() => expect(tTree.getByText("22/24 periods")).toBeTruthy());
    expect(tTree.queryByText("Open Full HR Record")).toBeNull();

    const exTree = renderVp(<VicePrincipalExamsScreen />);
    await waitFor(() => expect(exTree.getByText("Final Exam")).toBeTruthy());
    await act(async () => {
      fireEvent.click(exTree.getByText("Invigilation Duties"));
    });
    await waitFor(() => expect(exTree.getByText("Ms. Meera Joshi")).toBeTruthy());
    expect(exTree.queryByText("Publish Results")).toBeNull();

    const repTree = renderVp(<VicePrincipalReportsScreen />);
    await waitFor(() => expect(repTree.getByText("1 section(s)")).toBeTruthy());
    expect(repTree.getByText("3 pending • 12 graded • 9 chapters tracked")).toBeTruthy();

    // Hindi + Dark mode Operations smoke check across viewports
    const opsHiDark = renderVp(<VicePrincipalOperationsScreen />, { language: "hi", preference: "dark" });
    expect(opsHiDark.getByText("दैनिक संचालन")).toBeTruthy();

    // More screen hides Notices & Departments without grants, shows Reports & conditional My Workspace
    const moreNoEmp = renderVp(<VicePrincipalMoreScreen />);
    expect(moreNoEmp.queryByText("Notices")).toBeNull();
    expect(moreNoEmp.queryByText("Departments")).toBeNull();
    expect(moreNoEmp.getByText("Reports")).toBeTruthy();
    expect(moreNoEmp.queryByText("My Attendance")).toBeNull();

    useAuthStore.getState().setBootstrap(makeVpBootstrap({ withEmployee: true, withTeacherRole: true }));
    const moreWithEmp = renderVp(<VicePrincipalMoreScreen />);
    expect(moreWithEmp.getByText("My Attendance")).toBeTruthy();
    expect(moreWithEmp.queryByText("My Payslips")).toBeNull();
  });
});
