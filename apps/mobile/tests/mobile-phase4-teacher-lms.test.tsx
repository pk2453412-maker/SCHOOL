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
    throw new Error(`Unmocked fetch in teacher phase 4 mobile test: ${String(input)}`);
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

const mockRouter = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  canGoBack: () => true,
}));
const mockSearchParams = vi.hoisted(() => ({ current: {} as Record<string, string> }));

vi.mock("expo-router", () => ({
  useLocalSearchParams: () => mockSearchParams.current,
  useRouter: () => mockRouter,
}));

vi.mock("@react-native-async-storage/async-storage", () => {
  const mem = new Map<string, string>();
  return {
    default: {
      getItem: async (k: string) => mem.get(k) ?? null,
      setItem: async (k: string, v: string) => {
        mem.set(k, v);
      },
      removeItem: async (k: string) => {
        mem.delete(k);
      },
    },
  };
});

import { AppLocalizationProvider } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { AppThemeProvider } from "@/theme/ThemeProvider";
import TeacherCreateHomeworkScreen from "../app/(teacher)/homework-create";
import TeacherLessonPlansScreen from "../app/(teacher)/lesson-plans";
import TeacherSubmissionReviewScreen from "../app/(teacher)/submission-review";
import TeacherSyllabusScreen from "../app/(teacher)/syllabus";

function seedTeacherBootstrap(): MobileBootstrapPayload {
  return {
    apiVersion: "2026-04-01",
    user: {
      id: "user-t4",
      email: "teacher@sps.edu",
      name: "Meera Nair",
      phone: null,
      avatarUrl: null,
      preferredLanguage: "en",
      twoFactorVerified: true,
    },
    school: {
      id: "sch-1",
      schoolCode: "SPS-DEMO-001",
      name: "Sunrise Public School",
      logoUrl: null,
      timezone: "Asia/Kolkata",
      defaultLanguage: "en",
      status: "ACTIVE",
      theme: {
        primaryColor: "#06543F",
        heroColor: "#044C3C",
        accentMint: "#E4F5E7",
        modeDefault: "light",
      },
    },
    branch: {
      currentBranch: { id: "br-1", name: "Main Branch", code: "MAIN", status: "ACTIVE" },
      authorizedBranches: [{ id: "br-1", name: "Main Branch", code: "MAIN", status: "ACTIVE" }],
      scopeMode: "SINGLE_BRANCH",
    },
    academicSession: {
      currentSession: {
        id: "as-1",
        name: "2026-2027",
        status: "ACTIVE",
        isCurrent: true,
        isLocked: false,
        isArchived: false,
      },
      availableSessions: [
        {
          id: "as-1",
          name: "2026-2027",
          status: "ACTIVE",
          isCurrent: true,
          isLocked: false,
          isArchived: false,
        },
      ],
    },
    workspaces: {
      availableRoles: ["TEACHER", "CLASS_TEACHER"],
      defaultRole: "TEACHER",
      identities: {
        student: null,
        parent: null,
        employee: { id: "emp-1", employeeCode: "EMP-01", designation: "Teacher" },
      },
      children: [],
    },
    permissions: [
      "school.lms.homework.create",
      "school.lms.assignments.grade",
      "school.lms.materials.manage",
      "school.lms.lesson_plans.manage",
      "school.lms.quizzes.publish",
      "school.lms.questions.manage",
      "school.lms.syllabus.manage",
    ],
    featureFlags: ["lms", "homework", "academics"],
    releasePolicy: { minimumSupportedVersion: "1.0.0", recommendedVersion: "1.0.0", maintenanceMode: false },
  } as unknown as MobileBootstrapPayload;
}

const roots: Array<{ unmount: () => void }> = [];

function renderTeacherScreen(node: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  roots.push({
    unmount: () => {
      root.unmount();
      container.remove();
    },
  });
  act(() => {
    root.render(
      <QueryClientProvider client={qc}>
        <AppThemeProvider>
          <AppLocalizationProvider userLanguage="en" schoolDefaultLanguage="en">
            {node}
          </AppLocalizationProvider>
        </AppThemeProvider>
      </QueryClientProvider>,
    );
  });
  return getQueriesForElement(container);
}

function jsonOk(data: unknown, status = 200) {
  return new Response(JSON.stringify({ ok: true, data }), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("Phase 4 Mobile Teacher LMS Workflows (P0 regressions)", () => {
  beforeEach(() => {
    fetchStub.mockReset();
    mockRouter.push.mockReset();
    mockRouter.replace.mockReset();
    mockSearchParams.current = {};
    useAuthStore.setState({
      accessToken: "test-token",
      bootstrap: seedTeacherBootstrap(),
      activeRole: "TEACHER",
      authState: "authenticated",
      workspaceEpoch: 1,
    });
  });

  afterEach(() => {
    while (roots.length > 0) {
      roots.pop()?.unmount();
    }
  });

  it("uses canonical submission modes, prevents classrooms[0] fallback, defaults allowLateSubmission=false, converts Asia/Kolkata TZ, and avoids duplicate draft on failed publish (P0-01..P0-04, P0-07)", async () => {
    const requests: Array<{ path: string; method: string; body: Record<string, unknown> | null }> = [];
    let failPublish = true;

    fetchStub.mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      const method = (init?.method ?? "GET").toUpperCase();
      const body =
        typeof init?.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : null;
      requests.push({ path: url.pathname, method, body });

      if (url.pathname.endsWith("/lms/classrooms")) {
        return jsonOk({
          classrooms: [
            {
              id: "clr-1",
              title: "Grade 8 A Math",
              academicSessionId: "as-1",
              academicClassId: "cls-8",
              classSectionId: "sec-a",
              subjectId: "sub-math",
              status: "ACTIVE",
              academicClass: { id: "cls-8", name: "Grade 8" },
              classSection: { id: "sec-a", name: "A" },
              subject: { id: "sub-math", name: "Mathematics", code: "MATH" },
            },
            {
              id: "clr-2",
              title: "Grade 8 B Math",
              academicSessionId: "as-1",
              academicClassId: "cls-8",
              classSectionId: "sec-b",
              subjectId: "sub-math",
              status: "ACTIVE",
              academicClass: { id: "cls-8", name: "Grade 8" },
              classSection: { id: "sec-b", name: "B" },
              subject: { id: "sub-math", name: "Mathematics", code: "MATH" },
            },
          ],
        });
      }
      if (url.pathname.endsWith("/teacher/classes")) {
        return jsonOk({ classes: [] });
      }
      if (url.pathname.endsWith("/lms/rubrics")) {
        return jsonOk({ rubrics: [] });
      }
      if (url.pathname.endsWith("/lms/assignments") && method === "GET") {
        return jsonOk({ assignments: [] });
      }
      if (url.pathname.endsWith("/lms/assignments") && method === "POST") {
        return jsonOk({ assignment: { id: "hw-created-1" } }, 201);
      }
      if (url.pathname.endsWith("/lms/assignments/hw-created-1") && method === "PATCH") {
        return jsonOk({ assignment: { id: "hw-created-1" } });
      }
      if (url.pathname.endsWith("/lms/assignments/hw-created-1/publish") && method === "POST") {
        if (failPublish) {
          return new Response(
            JSON.stringify({ ok: false, error: { message: "Temporary gateway failure" } }),
            { status: 503, headers: { "content-type": "application/json" } },
          );
        }
        return jsonOk({ assignment: { id: "hw-created-1", status: "PUBLISHED" } });
      }
      throw new Error(`Unexpected fetch: ${method} ${url.pathname}`);
    });

    // Pass invalid section mismatch -> must NOT silently select clr-1 (P0-04)
    mockSearchParams.current = { classId: "cls-nonexistent", sectionId: "sec-x" };
    const screen = renderTeacherScreen(<TeacherCreateHomeworkScreen />);
    await waitFor(() =>
      expect(screen.getByText(/No authorized classroom matches/i)).toBeTruthy(),
    );

    // P0-01: canonical submission mode labels present, invalid legacy modes absent
    expect(screen.getByText("Photo upload")).toBeTruthy();
    expect(screen.getByText("Offline notebook submission")).toBeTruthy();
    expect(screen.queryByText("FILE_UPLOAD")).toBeNull();
    expect(screen.queryByText("OFFLINE_NOTEBOOK")).toBeNull();

    // Select Grade 8 B explicit classroom and fill fields
    act(() => fireEvent.click(screen.getByText("Grade 8 B · Mathematics")));
    act(() => fireEvent.click(screen.getByText("Offline notebook submission")));
    act(() =>
      fireEvent.change(screen.getByPlaceholderText(/Quadratic Equations/i), {
        target: { value: "Solve Algebra Ex 4.2" },
      }),
    );
    act(() =>
      fireEvent.change(screen.getByPlaceholderText(/Enter clear steps/i), {
        target: { value: "Complete problems 1 to 10 in notebook." },
      }),
    );
    act(() =>
      fireEvent.change(screen.getByLabelText("Due Date"), {
        target: { value: "2026-12-28" },
      }),
    );
    act(() =>
      fireEvent.change(screen.getByLabelText("Due Time"), {
        target: { value: "23:59" },
      }),
    );

    // First attempt: Draft succeeds, Publish fails (P0-07)
    act(() => fireEvent.click(screen.getByText("Publish Now")));
    await waitFor(() =>
      expect(screen.getByText(/Draft saved \(hw-created-1\), but publishing failed/i)).toBeTruthy(),
    );

    const postCreate = requests.filter((r) => r.path.endsWith("/lms/assignments") && r.method === "POST");
    expect(postCreate).toHaveLength(1);
    expect(postCreate[0]!.body).toMatchObject({
      digitalClassroomId: "clr-2",
      academicSessionId: "as-1",
      submissionMode: "OFFLINE_APPROVED",
      status: "DRAFT",
      allowLateSubmission: false,
      dueAtIso: "2026-12-28T18:29:00.000Z", // P0-03 Asia/Kolkata conversion
    });

    // Retry Publish Now -> MUST PATCH existing draft ID & call /publish without creating a 2nd draft!
    failPublish = false;
    act(() => fireEvent.click(screen.getByText("Publish Now")));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/(teacher)/homework"));
    expect(requests.filter((r) => r.path.endsWith("/lms/assignments") && r.method === "POST")).toHaveLength(1);
    expect(
      requests.filter((r) => r.path.endsWith("/lms/assignments/hw-created-1") && r.method === "PATCH"),
    ).toHaveLength(1);
  });

  it("enforces ungraded 0-mark protection, blocks >maxMarks (no 1000 fallback), and streams student attachments via canonical FileAsset route (P0-08, P0-12)", async () => {
    mockSearchParams.current = { assignmentId: "asg-1" };
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith("/lms/submissions")) {
        return jsonOk({
          submissions: [
            {
              id: "sub-graded",
              assignmentId: "asg-1",
              status: "SUBMITTED",
              revisionNumber: 1,
              textResponse: "My solution",
              assignment: { id: "asg-1", title: "Algebra Test", maxMarks: 20, allowResubmission: true },
              student: { id: "stu-1", firstName: "Aarav", lastName: "Sharma", admissionNumber: "ADM-1" },
              attachments: [
                {
                  id: "sa-1",
                  fileAssetId: "fa-student-1",
                  label: "solution.pdf",
                  fileAsset: { id: "fa-student-1", originalFilename: "solution.pdf", mimeType: "application/pdf" },
                },
              ],
              revisions: [],
              grade: null,
              feedbacks: [],
            },
            {
              id: "sub-ungraded",
              assignmentId: "asg-1",
              status: "SUBMITTED",
              revisionNumber: 1,
              textResponse: "Read chapters 1-2",
              assignment: { id: "asg-2", title: "Reading Task", maxMarks: 0, allowResubmission: false },
              student: { id: "stu-2", firstName: "Priya", lastName: "Verma", admissionNumber: "ADM-2" },
              attachments: [],
              revisions: [],
              grade: null,
              feedbacks: [],
            },
          ],
        });
      }
      throw new Error(`Unexpected URL: ${url.pathname}`);
    });

    const rev = renderTeacherScreen(<TeacherSubmissionReviewScreen />);
    await waitFor(() => expect(rev.getByText("Aarav Sharma")).toBeTruthy());

    // P0-12: Clicking submission attachment opens /api/v1/school/lms/files/fa-student-1 (NEVER /materials/.../stream)
    act(() => fireEvent.click(rev.getByText("solution.pdf")));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/(shared)/document-viewer",
      params: {
        title: "solution.pdf",
        path: "/api/v1/school/lms/files/fa-student-1",
        mimeType: "application/pdf",
        sensitive: "1",
      },
    });

    // P0-08: Entering 21 into a 20-mark assignment is blocked
    const markInput = rev.getByPlaceholderText("0 - 20");
    act(() => fireEvent.change(markInput, { target: { value: "21" } }));
    const draftButtons = rev.getAllByText("Save Draft");
    act(() => fireEvent.click(draftButtons[0]!));
    await waitFor(() =>
      expect(rev.getByText(/cannot exceed assignment maximum \(20\)/i)).toBeTruthy(),
    );

    // P0-08: Ungraded 0-mark task shows explicit ungraded notice without a marks input box
    expect(rev.getByText(/Ungraded assignment \(0 max marks\)/i)).toBeTruthy();
  });

  it("enforces Lesson Plan APPROVED gate for Mark Completed and Syllabus REVIEW_REQUIRED status", async () => {
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith("/teacher/lesson-plans")) {
        return jsonOk({
          assignments: [],
          lessonPlans: [
            {
              id: "lp-draft",
              branchId: "br-1",
              academicSessionId: "as-1",
              academicClassId: "cls-8",
              classSectionId: "sec-a",
              subjectId: "sub-1",
              planGranularity: "DAILY",
              plannedDate: "2026-12-29T03:30:00.000Z",
              title: "Draft Quadratic Plan",
              objectives: "Understand roots",
              teachingMethod: "Board",
              assessmentNotes: null,
              status: "DRAFT",
              reviewerComments: null,
              completedAt: null,
              subject: { id: "sub-1", name: "Math", code: "M" },
              academicClass: { id: "cls-8", name: "Grade 8" },
              classSection: { id: "sec-a", name: "A" },
              activities: [],
            },
            {
              id: "lp-approved",
              branchId: "br-1",
              academicSessionId: "as-1",
              academicClassId: "cls-8",
              classSectionId: "sec-a",
              subjectId: "sub-1",
              planGranularity: "DAILY",
              plannedDate: "2026-12-29T03:30:00.000Z",
              title: "Approved Linear Equations",
              objectives: "Solve ax+b=c",
              teachingMethod: "Examples",
              assessmentNotes: null,
              status: "APPROVED",
              reviewerComments: null,
              completedAt: null,
              subject: { id: "sub-1", name: "Math", code: "M" },
              academicClass: { id: "cls-8", name: "Grade 8" },
              classSection: { id: "sec-a", name: "A" },
              activities: [],
            },
          ],
        });
      }
      if (url.pathname.endsWith("/lms/syllabus")) {
        return jsonOk({
          syllabuses: [
            {
              id: "syl-1",
              title: "Grade 8 Mathematics CBSE",
              status: "PUBLISHED",
              academicSessionId: "as-1",
              academicClassId: "cls-8",
              subjectId: "sub-1",
              subject: { id: "sub-1", name: "Mathematics", code: "MATH" },
              academicClass: { id: "cls-8", name: "Grade 8" },
              completionSummary: {
                completionPercentage: 50,
                completedChapters: 0,
                totalChapters: 1,
                completedTopics: 2,
                totalTopics: 4,
              },
              versions: [
                {
                  id: "sv-1",
                  chapters: [
                    {
                      id: "ch-1",
                      chapterNumber: 1,
                      title: "Rational Numbers",
                      topics: [
                        { id: "t1", topicOrder: 1, title: "Properties" },
                        { id: "t2", topicOrder: 2, title: "Representation" },
                        { id: "t3", topicOrder: 3, title: "Operations" },
                        { id: "t4", topicOrder: 4, title: "Word Problems" },
                      ],
                      progressRecords: [
                        {
                          id: "pr-1",
                          status: "IN_PROGRESS",
                          completedTopics: 2,
                          totalTopics: 4,
                          completionPctBps: 5000,
                          teachingNotes: null,
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        });
      }
      throw new Error(`Unexpected URL: ${url.pathname}`);
    });

    const lp = renderTeacherScreen(<TeacherLessonPlansScreen />);
    await waitFor(() => expect(lp.getByText("Draft Quadratic Plan")).toBeTruthy());
    // Mark Completed appears ONLY once (for lp-approved, NEVER for lp-draft)
    expect(lp.getAllByText("Mark Completed")).toHaveLength(1);

    const syl = renderTeacherScreen(<TeacherSyllabusScreen />);
    await waitFor(() => expect(syl.getByText("01 · Rational Numbers")).toBeTruthy());
    act(() => fireEvent.click(syl.getByText("Update Progress")));
    expect(syl.getByText("REVIEW REQUIRED")).toBeTruthy();
    expect(syl.queryByText("REVISION")).toBeNull();
  });
});
