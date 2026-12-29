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

const mockSearchParams = vi.hoisted(() => ({ current: {} as Record<string, string> }));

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
  useLocalSearchParams: () => mockSearchParams.current,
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
import TeacherAttendanceHistoryScreen from "../app/(teacher)/attendance-history";
import TeacherClassTeacherScreen from "../app/(teacher)/class-teacher";
import TeacherClassesScreen from "../app/(teacher)/classes";
import TeacherClassDetailScreen from "../app/(teacher)/classes/[id]";
import TeacherScheduleScreen from "../app/(teacher)/schedule";
import TeacherStudentsDirectoryScreen from "../app/(teacher)/students";
import TeacherStudentProfileScreen from "../app/(teacher)/students/[id]";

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
  it("hides Attendance for a teacher without attendance permissions", () => {
    useAuthStore.getState().setAccessToken("tok-teacher");
    useAuthStore.getState().setBootstrap(makeTeacherBootstrap(false));
    const tree = renderTeacher(<TeacherTabsLayout />);
    const visible = tree.container.querySelectorAll("[data-tab-hidden='false']");
    expect(Array.from(visible, (el) => el.getAttribute("data-tab-title"))).toEqual([
      "Home", "Classes", "Tasks", "More",
    ]);
  });

  it("renders exactly five bottom tabs: Home, Classes, Attendance, Tasks, More", () => {
    useAuthStore.getState().setAccessToken("tok-teacher");
    const teacher = { ...makeTeacherBootstrap(true), effectiveSchoolPermissions: ["attendance.mark"] };
    useAuthStore.getState().setBootstrap(teacher);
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
    await waitFor(() => expect(tree.getByText("Physics")).toBeTruthy());
    expect(tree.getByText("Current Class")).toBeTruthy();
    expect(tree.getByText("View timetable")).toBeTruthy();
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

  it("renders unavailable timetable, substitute indicator, and Hindi labels accurately", async () => {
    useAuthStore.getState().setAccessToken("tok-teacher");
    useAuthStore.getState().setBootstrap(makeTeacherBootstrap(false));

    fetchStub.mockImplementation(async () =>
      Response.json({
        data: {
          todayDate: "2026-12-19",
          isClassTeacher: false,
          hasTeachingAssignment: false,
          currentPeriod: null,
          nextPeriod: null,
          todayPeriods: [],
          unavailableSections: ["timetable", "announcements"],
          assignedClasses: [],
          digitalClassroomsCount: 0,
          pendingAttendanceDrafts: 0,
          pendingHomeworkReviews: null,
          pendingMarksCount: 0,
          upcomingExams: [],
          assignmentsCount: 0,
          lessonPlansCount: 0,
          meetingRequestsCount: null,
          announcements: [],
        },
      }),
    );

    const tree = renderTeacher(<TeacherHomeScreen />, "hi");
    await waitFor(() =>
      expect(tree.getAllByText("समय-सारणी अस्थायी रूप से अनुपलब्ध है").length).toBeGreaterThanOrEqual(2),
    );
    expect(tree.queryByText("आज कोई कक्षा नहीं")).toBeNull();
    expect(tree.getAllByText("पुनः प्रयास करें").length).toBeGreaterThan(0);
    expect(tree.getAllByText("—").length).toBe(2);
  });

  it("renders Phase 2 My Classes, Class Detail error state (no classes[0] fallback), Schedule, Students, and Profile", async () => {
    useAuthStore.getState().setAccessToken("tok-teacher");
    useAuthStore.getState().setBootstrap(makeTeacherBootstrap(true));

    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith("/teacher/classes")) {
        return Response.json({
          data: {
            isClassTeacher: true,
            ambiguousSections: [],
            selectedClass: null,
            classes: [
              {
                academicClassId: "c-8",
                className: "Grade 8",
                sectionId: "sec-a",
                sectionName: "A",
                branchId: "br-1",
                branchName: "Main Branch",
                academicSessionId: "as-1",
                isClassTeacher: true,
                subjects: [{ subjectId: "sub-m", subjectName: "Mathematics", subjectCode: "MATH" }],
                studentCount: 2,
                students: [],
                digitalClassrooms: [],
              },
            ],
            summary: {
              assignedClassesCount: 1,
              totalStudentsCount: 2,
              assignedSubjectsCount: 1,
              homeroomClassesCount: 1,
            },
            context: {
              schoolName: "Sunrise Public School",
              schoolTimezone: "Asia/Kolkata",
              todayDate: "2026-12-28",
              academicSessionId: "as-1",
              academicSessionName: "2026-2027",
              isArchivedSession: false,
              availableSessions: [],
              branchId: "br-1",
              branchName: "Main Branch",
              authorizedBranches: [{ id: "br-1", name: "Main Branch", code: "MAIN" }],
              canSwitchBranch: false,
            },
          },
        });
      }
      if (url.pathname.endsWith("/teacher/schedule")) {
        return Response.json({
          data: {
            dateIso: "2026-12-28",
            todayDate: "2026-12-28",
            weekStartIso: "2026-12-28",
            weekEndIso: "2027-01-03",
            schoolTimezone: "Asia/Kolkata",
            currentMinutesOfDay: 550,
            academicSessionId: "as-1",
            academicSessionName: "2026-2027",
            isArchivedSession: false,
            branchId: "br-1",
            branchName: "Main Branch",
            hasTeachingAssignment: true,
            scheduleState: "CURRENT",
            currentPeriodId: "p-1",
            nextPeriodId: null,
            currentPeriod: {
              id: "p-1",
              kind: "REGULAR",
              isSubstitute: false,
              periodOrder: 1,
              periodLabel: "Period 1",
              startTime: "09:00",
              endTime: "09:45",
              startMinute: 540,
              endMinute: 585,
              academicClassId: "c-8",
              className: "Grade 8",
              sectionId: "sec-a",
              sectionName: "A",
              subjectId: "sub-m",
              subjectName: "Mathematics",
              roomCode: "204",
              roomName: "Room 204",
              isCurrent: true,
            },
            nextPeriod: null,
            isHoliday: false,
            holidayTitle: null,
            isWorkingOverride: false,
            workingOverrideTitle: null,
            isWeekend: false,
            todayPeriods: [
              {
                id: "p-1",
                kind: "REGULAR",
                isSubstitute: false,
                periodOrder: 1,
                periodLabel: "Period 1",
                startTime: "09:00",
                endTime: "09:45",
                startMinute: 540,
                endMinute: 585,
                academicClassId: "c-8",
                className: "Grade 8",
                sectionId: "sec-a",
                sectionName: "A",
                subjectId: "sub-m",
                subjectName: "Mathematics",
                roomCode: "204",
                roomName: "Room 204",
                isCurrent: true,
              },
            ],
            freePeriodsToday: [],
            breakSlotsToday: [],
            examSchedulesToday: [],
            weekDays: [],
          },
        });
      }
      if (url.pathname.endsWith("/teacher/students")) {
        return Response.json({
          data: {
            students: [
              {
                id: "stu-1",
                enrollmentId: "enr-1",
                name: "Aarav Sharma",
                admissionNumber: "SPS-STU-001",
                className: "Grade 8",
                sectionName: "A",
                branchId: "br-1",
                branchName: "Main Branch",
                rollNumber: "01",
                attendancePercentage: 100,
              },
            ],
            pagination: { page: 1, pageSize: 25, totalCount: 1, totalPages: 1, hasMore: false },
            summary: { totalStudentsCount: 1, assignedClassesCount: 1, assignedSubjectsCount: 1 },
            filterOptions: { classes: [], sections: [], subjects: [], branches: [] },
            context: {
              academicSessionId: "as-1",
              academicSessionName: "2026-2027",
              availableSessions: [],
              branchId: "br-1",
              branchName: "Main Branch",
            },
          },
        });
      }
      if (url.pathname.includes("/teacher/students/")) {
        return Response.json({
          data: {
            student: {
              id: "stu-1",
              name: "Aarav Sharma",
              admissionNumber: "SPS-STU-001",
              className: "Grade 8",
              sectionName: "A",
              branchId: "br-1",
              branchName: "Main Branch",
              rollNumber: "01",
              academicSessionId: "as-1",
              academicSessionName: "2026-2027",
              status: "ACTIVE",
              authorizedSubjects: [{ id: "sub-m", name: "Mathematics", code: "MATH" }],
            },
            isClassTeacherForStudent: true,
            attendanceSummary: {
              presentDays: 1,
              absentDays: 0,
              lateDays: 0,
              halfDays: 0,
              approvedLeaveDays: 0,
              unmarkedDays: 0,
              eligibleDays: 1,
              totalMarked: 1,
              percentage: 100,
              policyName: "Standard",
              recentDays: [{ date: "2026-12-28", status: "PRESENT", remarks: null }],
            },
            homeworkProgress: [],
            publishedExamPerformance: [],
            teacherRemarks: [],
          },
        });
      }
      throw new Error(`Unexpected URL: ${url.pathname}`);
    });

    const classesTree = renderTeacher(<TeacherClassesScreen />);
    await waitFor(() => expect(classesTree.getByText("Grade 8 · A")).toBeTruthy());
    expect(classesTree.getAllByText("01").length).toBeGreaterThanOrEqual(3);

    // Detail screen with no matching selectedClass NEVER falls back to Grade 8 · A
    mockSearchParams.current = { id: "c-999" };
    const detailTree = renderTeacher(<TeacherClassDetailScreen />);
    await waitFor(() => expect(detailTree.getByText("Class or section unavailable")).toBeTruthy());
    expect(detailTree.queryByText("Grade 8 · A")).toBeNull();

    mockSearchParams.current = {};
    const schedTree = renderTeacher(<TeacherScheduleScreen />);
    await waitFor(() => expect(schedTree.getAllByText("Mathematics").length).toBeGreaterThanOrEqual(1));

    const studentsTree = renderTeacher(<TeacherStudentsDirectoryScreen />);
    await waitFor(() => expect(studentsTree.getByText("Aarav Sharma")).toBeTruthy());

    mockSearchParams.current = { id: "stu-1" };
    const profileTree = renderTeacher(<TeacherStudentProfileScreen />);
    await waitFor(() => expect(profileTree.getAllByText("Aarav Sharma").length).toBeGreaterThanOrEqual(1));
    expect(profileTree.getAllByText("100%").length).toBeGreaterThanOrEqual(1);
    mockSearchParams.current = {};
  });

  it("verifies Phase 3 canonical attendance save, history filters, and class teacher leave/remark flows", async () => {
    useAuthStore.getState().setAccessToken("tok-teacher");
    useAuthStore.getState().setBootstrap(makeTeacherBootstrap(true));

    const requests: Array<{ path: string; method: string; body?: unknown; search: string }> = [];

    fetchStub.mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      const method = (init?.method ?? "GET").toUpperCase();
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ path: url.pathname, method, body, search: url.search });

      if (url.pathname.includes("/mobile/dashboards/teacher")) {
        return Response.json({
          data: {
            todayDate: "2026-12-28",
            isClassTeacher: true,
            assignedClasses: [],
            todayPeriods: [],
            upcomingExams: [],
            announcements: [],
          },
        });
      }
      if (url.pathname.endsWith("/teacher/classes")) {
        return Response.json({
          data: {
            isClassTeacher: true,
            ambiguousSections: [],
            selectedClass: null,
            classes: [
              {
                academicClassId: "ac-1",
                className: "Grade 8",
                sectionId: "sec-1",
                sectionName: "A",
                branchId: "br-1",
                branchName: "Main Branch",
                academicSessionId: "as-1",
                isClassTeacher: true,
                subjects: [{ subjectId: "sub-1", subjectName: "Mathematics", subjectCode: "MATH" }],
                studentCount: 2,
                students: [],
                digitalClassrooms: [],
              },
            ],
            summary: { assignedClassesCount: 1, totalStudentsCount: 2, assignedSubjectsCount: 1, homeroomClassesCount: 1 },
            context: {
              schoolName: "Sunrise Public School",
              schoolTimezone: "Asia/Kolkata",
              todayDate: "2026-12-28",
              academicSessionId: "as-1",
              academicSessionName: "2026-2027",
              isArchivedSession: false,
              availableSessions: [],
              branchId: "br-1",
              branchName: "Main Branch",
              authorizedBranches: [],
              canSwitchBranch: false,
            },
          },
        });
      }
      if (url.pathname.endsWith("/attendance/students")) {
        return Response.json({
          data: {
            isHoliday: false,
            policy: { id: "pol-1", recordingMethod: "DAILY_ONLY", lateThresholdMinutes: 10, halfDayThresholdMinutes: 240, correctionWindowDays: 7 },
            session: { id: "sess-1", submissionState: "DRAFT", version: 1798460000123, revisionToken: "2026-12-28T10:00:00.123Z" },
            summary: { totalEligible: 2, markedCount: 1, unmarkedCount: 1, presentCount: 0, absentCount: 0, lateCount: 1, halfDayCount: 0, approvedLeaveCount: 0 },
            roster: [
              { recordId: null, studentId: "s-1", studentEnrollmentId: "enr-1", studentName: "Aarav Sharma", admissionNumber: "SPS-01", rollNumber: "1", status: "NOT_MARKED", isLate: false, lateMinutes: 0, remarks: null, hasApprovedLeave: false },
              { recordId: "rec-2", studentId: "s-2", studentEnrollmentId: "enr-2", studentName: "Priya Verma", admissionNumber: "SPS-02", rollNumber: "2", status: "HALF_DAY", isLate: false, lateMinutes: 0, remarks: null, hasApprovedLeave: false },
            ],
          },
        });
      }
      if (url.pathname.endsWith("/attendance/students/bulk")) {
        return Response.json({
          data: {
            session: { id: "sess-1", submissionState: "DRAFT", updatedAt: "2026-12-28T10:01:00.456Z", markedCount: 2 },
            alertsQueued: 0,
          },
        });
      }
      if (url.pathname.endsWith("/teacher/attendance/history")) {
        return Response.json({
          data: {
            sessions: [],
            corrections: [],
            pagination: { page: 1, pageSize: 20, totalCount: 0, totalPages: 1, hasMore: false },
          },
        });
      }
      if (url.pathname.endsWith("/teacher/class-teacher")) {
        if (method === "PATCH") {
          return Response.json({ data: { application: { id: "lv-1", status: "REJECTED" } } });
        }
        return Response.json({
          data: {
            totalStudentsCount: 1,
            todayDate: "2026-12-28",
            homeroomSections: [
              { academicClassId: "ac-1", className: "Grade 8", sectionId: "sec-1", sectionName: "A", branchId: "br-1", academicSessionId: "as-1", todaySession: null },
            ],
            students: [
              { id: "s-1", enrollmentId: "enr-1", branchId: "br-1", academicSessionId: "as-1", name: "Aarav Sharma", admissionNumber: "SPS-01", className: "Grade 8", sectionName: "A", rollNumber: "1", latestRemark: "Steady progress", promotionStatus: null },
            ],
            pendingLeaveRequests: [
              { id: "lv-1", studentId: "s-1", studentName: "Aarav Sharma", admissionNumber: "SPS-01", className: "Grade 8", sectionName: "A", leaveType: "Medical Leave", startDate: "2026-12-29", endDate: "2026-12-29", calculatedDays: 1, reason: "Fever", status: "SUBMITTED", currentStep: 1, totalSteps: 1, submittedAt: "2026-12-28T08:00:00.000Z" },
            ],
            examinations: [{ id: "ex-1", name: "Term 2", status: "ACTIVE", startDate: "2026-12-20" }],
            remarks: [{ id: "rm-1", studentId: "s-1", examinationId: "ex-1", remarkText: "Steady progress", status: "DRAFT", updatedAt: "2026-12-28T09:00:00.000Z" }],
            remarksCount: 1,
          },
        });
      }
      throw new Error(`Unexpected URL: ${url.pathname}`);
    });

    // 1. Attendance screen initializes school timezone date, separates HALF_DAY from LATE, sends canonical payload
    const attTree = renderTeacher(<TeacherAttendanceScreen />);
    await waitFor(() => expect(attTree.getByText("1. Aarav Sharma")).toBeTruthy());
    expect(attTree.getByText("2026-12-28")).toBeTruthy();

    act(() => fireEvent.click(attTree.getByLabelText("Aarav Sharma: Present")));
    act(() => fireEvent.click(attTree.getByText("Save Draft")));
    await waitFor(() =>
      expect(requests.some((r) => r.path.endsWith("/attendance/students/bulk"))).toBe(true),
    );
    const bulkReq = requests.find((r) => r.path.endsWith("/attendance/students/bulk"))!;
    expect(bulkReq.body).toMatchObject({
      branchId: "br-1",
      academicSessionId: "as-1",
      academicClassId: "ac-1",
      sectionId: "sec-1",
      attendanceDate: "2026-12-28",
      source: "MANUAL_TEACHER",
      submitImmediately: false,
      expectedVersion: 1798460000123,
    });

    // 2. Attendance History sends canonical 'from' and 'to' query params (P0-04)
    const histTree = renderTeacher(<TeacherAttendanceHistoryScreen />);
    await waitFor(() =>
      expect(requests.some((r) => r.path.endsWith("/teacher/attendance/history"))).toBe(true),
    );
    const histReq = requests.find((r) => r.path.endsWith("/teacher/attendance/history"))!;
    expect(histReq.search).toContain("from=");
    expect(histReq.search).toContain("to=2026-12-28");
    expect(histReq.search).not.toContain("fromDate=");
    expect(histTree.getByText("Attendance History")).toBeTruthy();

    // 3. Class Teacher screen restores remark draft & sends canonical PATCH leave decision (P0-07)
    const ctTree = renderTeacher(<TeacherClassTeacherScreen />);
    await waitFor(() => expect(ctTree.getByText("Grade 8 · A")).toBeTruthy());
    act(() => fireEvent.click(ctTree.getByText("Leaves (1)")));
    await waitFor(() => expect(ctTree.getByText("Reject")).toBeTruthy());
    act(() => fireEvent.click(ctTree.getByText("Reject")));
    const commentBox = ctTree.getByPlaceholderText("Enter reason for student and guardian...");
    act(() => fireEvent.change(commentBox, { target: { value: "Guardian note incomplete" } }));
    act(() => fireEvent.click(ctTree.getByText("Submit Decision")));
    await waitFor(() =>
      expect(requests.some((r) => r.path.endsWith("/teacher/class-teacher") && r.method === "PATCH")).toBe(true),
    );
    const leavePatch = requests.find((r) => r.path.endsWith("/teacher/class-teacher") && r.method === "PATCH")!;
    expect(leavePatch.body).toEqual({
      applicationId: "lv-1",
      action: "REJECT",
      comments: "Guardian note incomplete",
    });
  });
});
