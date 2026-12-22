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
    throw new Error(`Unmocked fetch in Phase 08 test: ${String(input)}`);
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
  buildCoordinatorReviewQueue,
  classifyScheduleSlots,
  computeSyllabusCompletionDisplay,
  isAcademicCoordinatorAuthorized,
} from "@/features/coordinator/coordinator-api";
import { isRouteAuthorizedForSession } from "@/navigation/route-policy";
import { useAuthStore } from "@/stores/auth.store";
import { AppThemeProvider } from "@/theme/ThemeProvider";
import AcademicCoordinatorLayout from "../app/(academic-coordinator)/_layout";
import AcademicCoordinatorDashboardScreen from "../app/(academic-coordinator)/index";
import AcademicCoordinatorLessonPlansScreen from "../app/(academic-coordinator)/lesson-plans";
import AcademicCoordinatorSyllabusScreen from "../app/(academic-coordinator)/syllabus";
import AcademicCoordinatorTimetablesScreen from "../app/(academic-coordinator)/timetables";
import AcademicCoordinatorLmsResourcesScreen from "../app/(academic-coordinator)/lms-resources";
import AcademicCoordinatorQuestionBankScreen from "../app/(academic-coordinator)/question-bank";
import AcademicCoordinatorReportsScreen from "../app/(academic-coordinator)/reports";
import AcademicCoordinatorMoreScreen from "../app/(academic-coordinator)/more";

function makeCoordinatorBootstrap(opts?: {
  withEmployee?: boolean;
  withTeacherRole?: boolean;
  extraPermissions?: string[];
  enabledFeatures?: string[];
}): MobileBootstrapPayload {
  return {
    user: {
      id: "coord-1",
      fullName: "Ms. Sunita Coordinator",
      email: "coordinator@sunrise-demo.local",
      initials: "SC",
      twoFactorVerified: true,
      requiresTwoFactor: false,
      sessionId: "sess-coord-1",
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
      roleKeys: ["ACADEMIC_COORDINATOR"],
      roleNames: ["Academic Coordinator"],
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
          ? {
              id: "emp-coord-1",
              employeeCode: "EMP-AC",
              isTeacher: Boolean(opts?.withTeacherRole),
              isClassTeacher: false,
            }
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
        "classes.view",
        "sections.view",
        "subjects.view",
        "curriculum.view",
        "teachers.view",
        "timetable.view",
        "timetable.generate",
        "timetable.update",
        "timetable.approve",
        "timetable.publish",
        "timetable.manage_substitutions",
        "academics.view",
        "academics.assign_teachers",
        "academics.assign_class_teachers",
        "academics.view_workload",
        "academics.reports",
        "attendance.view",
        "attendance.reports",
        "school.exams.view",
        "school.exams.schedules.view",
        "school.exams.reports.view",
        "school.lms.view",
        "school.lms.lesson_plans.approve",
        "school.lms.assignments.review",
        "school.lms.progress.view",
        "school.lms.reports.view",
        "school.lms.reports.export",
        "school.lms.courses.create",
        "school.lms.courses.publish",
        "school.lms.questions.manage",
        "school.lms.quizzes.create",
        "school.lms.quizzes.publish",
        "homework.view",
        "homework.review",
        "grades.enter",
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
    branding: {
      schoolId: "school-sps",
      schoolName: "Sunrise Public School",
      shortName: "Sunrise",
      logoUrl: null,
      accentColorHex: "#1E40AF",
      darkAccentColorHex: "#60A5FA",
      secondaryColorHex: "#0F172A",
      splashBackgroundHex: "#1E40AF",
      appDisplayName: "Sunrise School",
    },
    notifications: { unreadCount: 1, pushEnabled: false },
  } as unknown as MobileBootstrapPayload;
}

function makeOkJson(data: unknown): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function makeErrorResponse(status: number, message: string): Response {
  return new Response(JSON.stringify({ success: false, error: { message }, message }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const mountedRoots: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

function renderWithProviders(
  node: React.ReactElement,
  opts?: { language?: "en" | "hi"; mode?: "light" | "dark" },
) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const root = createRoot(container);
  act(() => {
    root.render(
      <QueryClientProvider client={queryClient}>
        <AppThemeProvider preference={opts?.mode ?? "light"}>
          <AppLocalizationProvider userLanguage={opts?.language ?? "en"}>{node}</AppLocalizationProvider>
        </AppThemeProvider>
      </QueryClientProvider>,
    );
  });
  mountedRoots.push({ root, container });
  const q = getQueriesForElement(container);
  return {
    container,
    queryClient,
    ...q,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

describe("Phase 08: Academic Coordinator Mobile Workspace", () => {
  beforeEach(() => {
    fetchStub.mockReset();
    useAuthStore.getState().resetAll();
    useAuthStore.getState().setAccessToken("token-coord-1");
    useAuthStore.getState().setBootstrap(makeCoordinatorBootstrap());
    useAuthStore.getState().setActiveRole("ADMIN");
  });

  afterEach(() => {
    while (mountedRoots.length > 0) {
      const item = mountedRoots.pop()!;
      act(() => item.root.unmount());
      item.container.remove();
    }
    document.body.innerHTML = "";
  });

  it("1. Enforces dedicated Academic Coordinator routing and role isolation", () => {
    const coord = makeCoordinatorBootstrap();
    expect(isAcademicCoordinatorAuthorized(coord)).toBe(true);
    expect(homeRouteForRole("ADMIN", coord)).toBe("/(academic-coordinator)");

    expect(isRouteAuthorizedForSession("/(academic-coordinator)", coord, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(academic-coordinator)/lesson-plans", coord, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(academic-coordinator)/syllabus", coord, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(academic-coordinator)/timetables", coord, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(academic-coordinator)/lms-resources", coord, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(academic-coordinator)/question-bank", coord, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(academic-coordinator)/reports", coord, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(leadership)/academics/allocations", coord, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(leadership)/academics/workload", coord, "ADMIN")).toBe(true);

    // Denied workspaces
    expect(isRouteAuthorizedForSession("/(principal)", coord, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(vice-principal)", coord, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(admin)", coord, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(owner)", coord, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(accountant)", coord, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(platform)", coord, "ADMIN")).toBe(false);
    expect(isRouteAuthorizedForSession("/(roles)/exams", coord, "ADMIN")).toBe(false);

    // Non-coordinator Teacher denied from coordinator group
    const teacherOnly = {
      ...coord,
      workspaces: {
        ...coord.workspaces,
        availableRoles: ["TEACHER"] as ["TEACHER"],
        roleKeys: ["TEACHER"],
        roleNames: ["Teacher"],
      },
    } as MobileBootstrapPayload;
    expect(isAcademicCoordinatorAuthorized(teacherOnly)).toBe(false);
    expect(isRouteAuthorizedForSession("/(academic-coordinator)", teacherOnly, "TEACHER")).toBe(false);
  });

  it("2. Registers the 5 localized EN & HI bottom tabs plus hidden workflow routes", () => {
    const enView = renderWithProviders(React.createElement(AcademicCoordinatorLayout), {
      language: "en",
    });
    const tabsEn = Array.from(enView.container.querySelectorAll("[data-tab-name]")).map((el) => ({
      name: el.getAttribute("data-tab-name"),
      title: el.getAttribute("data-tab-title"),
      hidden: el.getAttribute("data-tab-hidden"),
    }));
    expect(tabsEn.filter((t) => t.hidden === "false")).toEqual([
      { name: "index", title: "Home", hidden: "false" },
      { name: "academics", title: "Academics", hidden: "false" },
      { name: "schedule", title: "Schedule", hidden: "false" },
      { name: "progress", title: "Progress", hidden: "false" },
      { name: "more", title: "More", hidden: "false" },
    ]);
    expect(tabsEn.filter((t) => t.hidden === "true").map((t) => t.name)).toEqual([
      "lesson-plans",
      "syllabus",
      "timetables",
      "lms-resources",
      "question-bank",
      "reports",
    ]);
    enView.unmount();

    const hiView = renderWithProviders(React.createElement(AcademicCoordinatorLayout), {
      language: "hi",
    });
    const visibleHiTitles = Array.from(hiView.container.querySelectorAll("[data-tab-name]"))
      .filter((el) => el.getAttribute("data-tab-hidden") === "false")
      .map((el) => el.getAttribute("data-tab-title"));
    expect(visibleHiTitles).toEqual(["होम", "शिक्षण", "समय-सारणी", "प्रगति", "अधिक"]);
    hiView.unmount();
  });

  it("3. Renders dashboard from /dashboards/academic-coordinator and surfaces API errors cleanly", async () => {
    fetchStub.mockImplementation(async (input) => {
      if (String(input).includes("/api/v1/mobile/dashboards/academic-coordinator")) {
        return makeOkJson({
          currentTimeMinutes: 9 * 60 + 20,
          counts: {
            totalClasses: 14,
            totalSubjects: 28,
            avgSyllabusCompletionPercent: 64,
            behindSyllabusCount: 2,
            pendingLessonPlans: 4,
            draftTimetables: 1,
            publishedTimetables: 2,
            pendingGradingCount: 5,
            overloadedTeachers: 1,
            activeSubstitutionsToday: 1,
            upcomingExamsCount: 2,
          },
          dailySlots: [
            {
              id: "slot-1",
              timetable_id: "tt-1",
              version_id: "ver-1",
              start_time: "09:00",
              end_time: "09:45",
              subject_name: "Physics",
              class_name: "Class 10",
              section_name: "A",
              teacher_name: "Mr. Verma",
            },
          ],
        });
      }
      return makeErrorResponse(500, "Unexpected URL");
    });

    const view = renderWithProviders(React.createElement(AcademicCoordinatorDashboardScreen));
    await waitFor(() => {
      expect(view.getByText("Today's Schedule")).toBeTruthy();
      expect(view.getByText("Needs Review")).toBeTruthy();
      expect(view.getAllByText(/4 pending lesson plan/i).length).toBeGreaterThan(0);
      expect(view.getAllByText(/2 syllabus track\(s\) below 50%/i).length).toBeGreaterThan(0);
      expect(view.getAllByText(/09:00–09:45 • Class 10 A/).length).toBeGreaterThan(0);
    });
    expect(fetchStub.mock.calls.some((c) => String(c[0]).includes("/api/v1/mobile/dashboards/academic-coordinator"))).toBe(true);
    view.unmount();

    // Error state instead of silent zeros
    fetchStub.mockImplementation(async () => makeErrorResponse(422, "Academic database timeout"));
    const errView = renderWithProviders(React.createElement(AcademicCoordinatorDashboardScreen));
    await waitFor(() => {
      expect(errView.getByText(/Academic database timeout/i)).toBeTruthy();
      expect(errView.getByText("Retry")).toBeTruthy();
    });
    errView.unmount();
  });

  it("4. Supports Lesson Plan review: empty-feedback validation, REQUEST_CHANGES & APPROVE with confirmation", async () => {
    const reviewBodies: unknown[] = [];
    fetchStub.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/school/lms/lesson-plans/lp-1/review")) {
        reviewBodies.push(JSON.parse(String(init?.body ?? "{}")));
        return makeOkJson({ lessonPlan: { id: "lp-1", status: "REVISION_REQUESTED" } });
      }
      if (url.includes("/api/v1/school/lms/lesson-plans")) {
        return makeOkJson({
          lessonPlans: [
            {
              id: "lp-1",
              title: "Newton's Laws Lab Plan",
              planGranularity: "DAILY",
              plannedDate: "2026-12-23T00:00:00.000Z",
              objectives: "Demonstrate 2nd law with trolley cart",
              teachingMethod: "Lab demo",
              status: "SUBMITTED",
              subject: { id: "sub-1", name: "Physics", code: "PHY" },
              academicClass: { id: "cls-1", name: "Class 9" },
              activities: [{ id: "act-1", title: "Lab experiment", durationMins: 20 }],
            },
          ],
        });
      }
      return makeOkJson({});
    });

    const view = renderWithProviders(React.createElement(AcademicCoordinatorLessonPlansScreen));
    await waitFor(() => {
      expect(view.getByText("Newton's Laws Lab Plan")).toBeTruthy();
    });

    await act(async () => {
      fireEvent.click(view.getByText("Newton's Laws Lab Plan"));
    });
    await waitFor(() => {
      expect(view.getByText("Demonstrate 2nd law with trolley cart")).toBeTruthy();
    });

    // Request Revision without feedback fails client validation
    await act(async () => {
      fireEvent.click(view.getByText("Request Revision"));
    });
    expect(view.getByText(/Please enter revision remarks/i)).toBeTruthy();

    // Enter feedback -> confirm -> sends POST
    const feedbackInput = view.getByLabelText("Reviewer Feedback");
    await act(async () => {
      fireEvent.change(feedbackInput, { target: { value: "Add safety checklist before trolley test." } });
    });
    await act(async () => {
      fireEvent.click(view.getByText("Request Revision"));
    });
    await waitFor(() => {
      expect(view.getByText("Request Lesson Plan Revision")).toBeTruthy();
    });
    const confirmButtons = view.getAllByText("Request Revision");
    await act(async () => {
      fireEvent.click(confirmButtons[confirmButtons.length - 1]);
    });

    await waitFor(() => {
      expect(reviewBodies).toEqual([
        {
          action: "REQUEST_CHANGES",
          comments: "Add safety checklist before trolley test.",
          requiresApproval: true,
        },
      ]);
    });
    view.unmount();
  });

  it("5. Computes weighted syllabus completion and renders chapter learning outcomes", async () => {
    const pct = computeSyllabusCompletionDisplay({
      id: "syl-1",
      title: "Mathematics Grade 8",
      status: "ACTIVE",
      versions: [
        {
          id: "v-1",
          chapters: [
            {
              id: "ch-1",
              chapterNumber: 1,
              title: "Rational Numbers",
              topics: [
                { id: "t-1", topicOrder: 1, title: "Properties", learningOutcome: "Simplify fractions" },
                { id: "t-2", topicOrder: 2, title: "Number line", learningOutcome: "Plot rationals" },
              ],
              progressRecords: [{ status: "COMPLETED", completedTopics: 2 }],
            },
            {
              id: "ch-2",
              chapterNumber: 2,
              title: "Linear Equations",
              topics: [
                { id: "t-3", topicOrder: 1, title: "One variable", learningOutcome: "Solve equations" },
                { id: "t-4", topicOrder: 2, title: "Applications" },
              ],
              progressRecords: [{ status: "IN_PROGRESS", completedTopics: 0 }],
            },
          ],
        },
      ],
    });
    expect(pct).toBe(50);

    fetchStub.mockImplementation(async (input) => {
      if (String(input).includes("/api/v1/school/lms/syllabus")) {
        return makeOkJson({
          syllabuses: [
            {
              id: "syl-1",
              title: "Algebra Term 1",
              status: "ACTIVE",
              subject: { id: "s1", name: "Maths" },
              academicClass: { id: "c1", name: "Class 8" },
              versions: [
                {
                  id: "v-1",
                  chapters: [
                    {
                      id: "ch-1",
                      chapterNumber: 1,
                      title: "Rational Numbers",
                      topics: [
                        { id: "t-1", topicOrder: 1, title: "Intro", learningOutcome: "Apply closure law" },
                      ],
                      progressRecords: [{ status: "IN_PROGRESS", completedTopics: 0 }],
                    },
                  ],
                },
              ],
            },
          ],
        });
      }
      return makeOkJson({});
    });

    const view = renderWithProviders(React.createElement(AcademicCoordinatorSyllabusScreen));
    await waitFor(() => {
      expect(view.getByText("Algebra Term 1")).toBeTruthy();
    });
    await act(async () => {
      fireEvent.click(view.getByText("Algebra Term 1"));
    });
    await waitFor(() => {
      expect(view.getByText(/Apply closure law/i)).toBeTruthy();
    });
    view.unmount();
  });

  it("6. Blocks Master Timetable publish on hard conflicts and publishes clean versions on confirm", async () => {
    let conflictCount = 1;
    const publishCalls: unknown[] = [];
    fetchStub.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/api/v1/school/timetables")) {
        return makeOkJson([
          {
            id: "tt-master-1",
            name: "AY 2026-27 Main Timetable",
            branch_name: "Main Campus",
            lifecycle_status: "DRAFT",
            current_draft_version_id: "ver-10",
          },
        ]);
      }
      if (url.endsWith("/api/v1/school/timetables/tt-master-1")) {
        return makeOkJson({
          timetable: {
            id: "tt-master-1",
            name: "AY 2026-27 Main Timetable",
            lifecycle_status: "DRAFT",
            current_draft_version_id: "ver-10",
          },
          versions: [
            {
              id: "ver-10",
              version_number: 2,
              status: "DRAFT",
              hard_conflict_count: conflictCount,
              soft_conflict_count: 1,
            },
          ],
          entries: [
            {
              id: "ent-1",
              weekday: 1,
              start_time: "08:30",
              end_time: "09:15",
              subject_name: "English",
            },
          ],
          conflicts:
            conflictCount > 0
              ? [
                  {
                    id: "cf-1",
                    severity: "HARD",
                    category: "TEACHER_DOUBLE_BOOKING",
                    message: "Teacher double booked in Period 2",
                  },
                ]
              : [],
          publications: [],
        });
      }
      if (url.endsWith("/api/v1/school/timetables/tt-master-1/publish")) {
        publishCalls.push(JSON.parse(String(init?.body ?? "{}")));
        return makeOkJson({ ok: true });
      }
      return makeOkJson({});
    });

    const view1 = renderWithProviders(React.createElement(AcademicCoordinatorTimetablesScreen));
    await waitFor(() => {
      expect(view1.getByText(/Resolve 1 hard conflict/i)).toBeTruthy();
    });
    const publishBtnDisabled = view1.getByRole("button", { name: "Publish" });
    expect(publishBtnDisabled.getAttribute("aria-disabled")).toBe("true");
    view1.unmount();

    // Conflict-free state allows confirmation & publish
    conflictCount = 0;
    const view2 = renderWithProviders(React.createElement(AcademicCoordinatorTimetablesScreen));
    await waitFor(() => {
      expect(view2.getByText("CONFLICT FREE")).toBeTruthy();
    });
    await act(async () => {
      fireEvent.click(view2.getByRole("button", { name: "Publish" }));
    });
    await waitFor(() => {
      expect(view2.getByText("Publish Master Timetable")).toBeTruthy();
    });
    const allPublish = view2.getAllByRole("button", { name: "Publish" });
    await act(async () => {
      fireEvent.click(allPublish[allPublish.length - 1]);
    });
    await waitFor(() => {
      expect(publishCalls).toEqual([{ action: "PUBLISH", versionId: "ver-10" }]);
    });
    view2.unmount();
  });

  it("7. Grades LMS submissions, redacts answer keys unless permitted & publishes draft quizzes", async () => {
    const gradeBodies: unknown[] = [];
    const quizPublishUrls: string[] = [];

    fetchStub.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/api/v1/school/lms/submissions/sub-1/grade")) {
        gradeBodies.push(JSON.parse(String(init?.body ?? "{}")));
        return makeOkJson({ ok: true });
      }
      if (url.includes("/api/v1/school/lms/submissions")) {
        return makeOkJson({
          submissions: [
            {
              id: "sub-1",
              status: "SUBMITTED",
              assignment: { id: "asg-1", title: "Fractions Worksheet", maxMarks: 20 },
              student: { firstName: "Aarav", lastName: "Sharma", admissionNumber: "ADM-11" },
            },
          ],
        });
      }
      if (url.includes("/api/v1/school/lms/question-bank")) {
        return makeOkJson({
          questions: [
            {
              id: "q-1",
              questionType: "MCQ",
              difficulty: "MEDIUM",
              bank: { id: "b-1", title: "Science Ch 2" },
              versions: [
                {
                  id: "qv-1",
                  promptText: "SI unit of Force is?",
                  maxMarks: 2,
                  options: [
                    { id: "o-1", optionCode: "A", optionText: "Newton", isCorrect: true },
                    { id: "o-2", optionCode: "B", optionText: "Joule", isCorrect: false },
                  ],
                },
              ],
            },
          ],
        });
      }
      if (url.includes("/api/v1/school/lms/quizzes/qz-1/publish")) {
        quizPublishUrls.push(url);
        return makeOkJson({ quiz: { id: "qz-1", status: "PUBLISHED" } });
      }
      if (url.includes("/api/v1/school/lms/quizzes")) {
        return makeOkJson({
          quizzes: [
            {
              id: "qz-1",
              title: "Unit 1 Diagnostic Quiz",
              status: "DRAFT",
              maxMarks: 25,
              durationMinutes: 20,
              subject: { name: "Physics" },
              academicClass: { name: "Class 9" },
            },
          ],
        });
      }
      return makeOkJson({});
    });

    const lmsView = renderWithProviders(React.createElement(AcademicCoordinatorLmsResourcesScreen));
    await waitFor(() => {
      expect(lmsView.getByText("Fractions Worksheet")).toBeTruthy();
    });
    await act(async () => {
      fireEvent.click(lmsView.getByText("Fractions Worksheet"));
    });
    await waitFor(() => {
      expect(lmsView.getByLabelText("Obtained Marks")).toBeTruthy();
    });
    await act(async () => {
      fireEvent.change(lmsView.getByLabelText("Obtained Marks"), { target: { value: "18" } });
    });
    await act(async () => {
      fireEvent.click(lmsView.getByText("Grade"));
    });
    await waitFor(() => {
      expect(gradeBodies).toEqual([
        {
          action: "GRADED",
          obtainedMarks: 18,
          feedbackText: undefined,
          criterionScores: [],
        },
      ]);
    });
    lmsView.unmount();

    // Question bank without view_answers -> hidden
    const qbView = renderWithProviders(React.createElement(AcademicCoordinatorQuestionBankScreen));
    await waitFor(() => {
      expect(qbView.getByText("SI unit of Force is?")).toBeTruthy();
    });
    await act(async () => {
      fireEvent.click(qbView.getByText("SI unit of Force is?"));
    });
    await waitFor(() => {
      expect(qbView.getByText("Answer Key Restricted")).toBeTruthy();
      expect(qbView.queryByText("Correct")).toBeNull();
    });
    await act(async () => {
      fireEvent.click(qbView.getByRole("button", { name: "Close" }));
    });
    await act(async () => {
      fireEvent.click(qbView.getByRole("tab", { name: "Quizzes" }));
    });
    await waitFor(() => {
      expect(qbView.getByText("Unit 1 Diagnostic Quiz")).toBeTruthy();
    });
    await act(async () => {
      fireEvent.click(qbView.getByRole("button", { name: "Publish" }));
    });
    await waitFor(() => {
      expect(qbView.getByText("Publish Online Quiz")).toBeTruthy();
    });
    const pubBtns = qbView.getAllByText("Publish");
    await act(async () => {
      fireEvent.click(pubBtns[pubBtns.length - 1]);
    });
    await waitFor(() => {
      expect(quizPublishUrls.length).toBe(1);
    });
    qbView.unmount();
  });

  it("8. Operational Reports avoids 403 /api/v1/school/reports and More honors employee/Hindi/Dark mode", async () => {
    fetchStub.mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/v1/school/reports?")) {
        throw new Error("Should not call school.reports.view restricted endpoint");
      }
      if (url.includes("/api/v1/school/academics/reports")) {
        return makeOkJson({
          reportKey: "class_strength",
          rowCount: 1,
          rows: [{ class_code: "10", class_name: "Class 10", section_code: "A", capacity: 40 }],
        });
      }
      if (url.includes("/api/v1/school/lms/analytics")) {
        return makeOkJson({
          analytics: {
            studentCompletion: { completionPercent: 72 },
            cohort: { pendingGradingCount: 3 },
            syllabusChaptersTracked: 18,
          },
        });
      }
      if (url.includes("/api/v1/school/attendance/dashboard")) {
        return makeOkJson({
          studentAttendance: { presentCount: 320, totalRecords: 350 },
          staffAttendance: { presentCount: 28, totalRecords: 30 },
        });
      }
      return makeOkJson({});
    });

    const repView = renderWithProviders(React.createElement(AcademicCoordinatorReportsScreen));
    await waitFor(() => {
      expect(repView.getAllByText("Class & Section Strength").length).toBeGreaterThan(0);
      expect(repView.getByText(/72% lesson completion/i)).toBeTruthy();
      expect(repView.getByText(/320\/350 students/i)).toBeTruthy();
    });
    expect(fetchStub.mock.calls.some((c) => /\/api\/v1\/school\/reports(\?|$)/.test(String(c[0])))).toBe(false);
    repView.unmount();

    // More without employee identity -> hides My Workspace
    const moreNoEmp = renderWithProviders(React.createElement(AcademicCoordinatorMoreScreen));
    expect(moreNoEmp.queryByText("My Workspace")).toBeNull();
    moreNoEmp.unmount();

    // More with employee identity in Dark + Hindi mode -> shows My Workspace without My Payslips
    useAuthStore.getState().setBootstrap(makeCoordinatorBootstrap({ withEmployee: true }));
    const moreHiDark = renderWithProviders(React.createElement(AcademicCoordinatorMoreScreen), {
      language: "hi",
      mode: "dark",
    });
    expect(moreHiDark.getByText("मेरा कार्यस्थल")).toBeTruthy();
    expect(moreHiDark.queryByText("मेरी वेतन पर्चियाँ")).toBeNull();
    moreHiDark.unmount();

    // Sanity check schedule classifier helper
    const classified = classifyScheduleSlots(
      [
        {
          id: "s1",
          timetable_id: "t1",
          version_id: "v1",
          start_time: "08:00",
          end_time: "08:45",
          subject_name: "Maths",
          class_name: "8",
          section_name: "A",
          teacher_name: "Mr. X",
        },
        {
          id: "s2",
          timetable_id: "t1",
          version_id: "v1",
          start_time: "10:00",
          end_time: "10:45",
          subject_name: "Science",
          class_name: "8",
          section_name: "A",
          teacher_name: "Ms. Y",
        },
      ],
      10 * 60 + 15,
    );
    expect(classified.completed.length).toBe(1);
    expect(classified.current.length).toBe(1);
    expect(buildCoordinatorReviewQueue(undefined, {
      canReviewLessonPlans: true,
      canViewSyllabus: true,
      canViewTimetable: true,
      canReviewSubmissions: true,
      canViewWorkload: true,
      canManageSubstitutes: true,
      canViewExams: true,
    })).toEqual([]);
  });
});
