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
    throw new Error(`Unmocked fetch in Phase 13 test: ${String(input)}`);
  });
  vi.stubGlobal("fetch", fn);
  return fn;
});

vi.mock("@react-native-community/netinfo", () => {
  const online = { isConnected: true, isInternetReachable: true };
  return { default: { fetch: async () => online }, useNetInfo: () => online };
});

vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children?: React.ReactNode }) => React.createElement("div", null, children),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

vi.mock("expo-camera", () => ({
  CameraView: ({ onBarcodeScanned }: { onBarcodeScanned?: (e: { data: string }) => void }) =>
    React.createElement(
      "div",
      { "data-testid": "expo-camera" },
      React.createElement("button", { type: "button", onClick: () => onBarcodeScanned?.({ data: "ADMIT:AC-2027-0001" }) }, "Simulate Scan"),
    ),
  useCameraPermissions: () => [{ granted: true }, vi.fn(async () => ({ granted: true }))],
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

const routerPush = vi.fn();
const routerReplace = vi.fn();
vi.mock("expo-router", () => ({
  Tabs: Object.assign(({ children }: { children?: React.ReactNode }) => React.createElement("div", null, children), {
    Screen: ({ name }: { name: string }) => React.createElement("span", { "data-tab-name": name }),
  }),
  Redirect: ({ href }: { href: string }) => React.createElement("div", { "data-href": href }),
  useLocalSearchParams: () => ({}),
  useRouter: () => ({ push: routerPush, replace: routerReplace, back: vi.fn(), canGoBack: () => true }),
}));

import { AppLocalizationProvider } from "@/localization/i18n";
import { AppThemeProvider } from "@/design-system";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { TARGET_12_ROLE_REGISTRY } from "@/features/workspace/role-registry";
import { isRouteAuthorizedForSession } from "@/navigation/route-policy";
import { useAuthStore } from "@/stores/auth.store";
import { ExamHomeScreen } from "@/features/exams/screens/ExamHomeScreen";
import { ExamPlanningScreen } from "@/features/exams/screens/ExamPlanningScreen";
import { ExamCandidatesHallsScreen } from "@/features/exams/screens/ExamCandidatesHallsScreen";
import { ExamPapersDocsScreen } from "@/features/exams/screens/ExamPapersDocsScreen";
import { ExamMarksModuleScreen } from "@/features/exams/screens/ExamMarksModuleScreen";
import { ExamResultsModuleScreen } from "@/features/exams/screens/ExamResultsModuleScreen";
import { ExamMoreAndAccountScreen } from "@/features/exams/screens/ExamMoreAndAccountScreen";
import { assertExamOfflineActionAllowed, queueExamDraft, loadExamDrafts } from "@/features/exams/exams-offline";

function makeControllerBootstrap(): MobileBootstrapPayload {
  return {
    user: { id: "u-ctrl", fullName: "Dr. Kavita Rao", email: "ctrl@arclivo.test", initials: "KR" },
    school: {
      id: "10000000-0000-4000-8000-000000000001",
      name: "Arclivo Public School",
      shortName: "Arclivo",
      code: "APS-001",
      slug: "arclivo-demo",
      status: "ACTIVE",
      logoUrl: null,
      accentColorHex: "#1D4ED8",
      darkAccentColorHex: "#60A5FA",
      defaultLanguage: "en",
      timezone: "Asia/Kolkata",
      currency: "INR",
    },
    branch: {
      currentBranch: { id: "b-1", name: "Main Campus", code: "MAIN" },
      authorizedBranches: [{ id: "b-1", name: "Main Campus", code: "MAIN" }],
      canSwitchBranch: false,
      canViewAllBranches: false,
    },
    academicSession: {
      currentSession: { id: "s-1", name: "2026-27", isCurrent: true },
      availableSessions: [{ id: "s-1", name: "2026-27", isCurrent: true }],
      isHistorical: false,
      isLocked: false,
    },
    workspaces: {
      schools: [],
      availableRoles: ["ADMIN"],
      activeRole: "ADMIN",
      roleKeys: ["EXAMINATION_CONTROLLER"],
      roleNames: ["Examination Controller"],
      identities: { student: null, employee: null, children: [] },
      operationalRoles: { librarian: false, transport: false, hostel: false, inventory: false, reception: false },
    },
    capabilities: {
      enabledFeatures: ["examinations", "lms", "hr"],
      permissions: [
        "examinations.view",
        "examinations.create",
        "examinations.schedule",
        "examinations.manage",
        "examinations.approve_results",
        "examinations.publish_results",
        "marks.enter",
        "report_cards.generate",
        "school.exams.view",
        "school.exams.configure",
        "school.exams.manage_seating",
        "school.exams.manage_invigilators",
        "school.exams.mark_attendance",
        "school.exams.marks.enter",
      ],
      schoolWidePermissions: ["examinations.view"],
    },
    notifications: { unreadCount: 3 },
  } as unknown as MobileBootstrapPayload;
}

const mockWorkspace = {
  examinations: [
    {
      id: "ex-1",
      code: "ANN-2027",
      name: "Annual Board Exam",
      status: "SCHEDULED",
      startDate: "2027-03-01T00:00:00Z",
      endDate: "2027-03-15T00:00:00Z",
      _count: { candidates: 45, schedules: 5, marksSubmissions: 4, admitCards: 45, seats: 40, recheckingApplications: 1 },
    },
  ],
  activeExamId: "ex-1",
  overview: {
    totalExaminations: 1,
    upcomingExaminations: 1,
    ongoingExaminations: 0,
    completedExaminations: 0,
    registeredStudents: 45,
    eligibleStudents: 44,
    examinationRooms: 2,
    assignedInvigilators: 2,
    pendingMarksSubmissions: 1,
    unverifiedMarksSubmissions: 1,
    pendingCorrections: 1,
    openRechecking: 1,
    paperCounts: { submitted: 1, approved: 2, returned: 0 },
  },
  seatingCapacity: { totalAvailableSeats: 40, shortage: 5, sufficient: false },
  publicationReadiness: { ready: false, blockingReasons: ["1 marks batch(es) pending submission"] },
  todaySchedules: [
    {
      id: "sch-1",
      examDate: "2027-03-02",
      startMinute: 540,
      endMinute: 720,
      examination: { id: "ex-1", name: "Annual Board Exam" },
      academicClass: { name: "Class 10" },
      subject: { name: "Mathematics", code: "MAT" },
      examinationRoom: { classroom: { name: "Hall A" } },
    },
  ],
  alerts: [
    {
      id: "a-1",
      category: "INSUFFICIENT_EXAM_CAPACITY",
      severity: "URGENT",
      title: "Shortfall of 5 exam seat(s)",
      detail: "40 seats available for 45 candidates",
      targetRoute: "/(roles)/exams-halls",
    },
  ],
  records: [
    {
      id: "rec-qp-1",
      examinationId: "ex-1",
      academicClassId: null,
      subjectId: null,
      roomId: null,
      kind: "QUESTION_PAPER",
      title: "Mathematics Set A Paper",
      status: "SUBMITTED",
      priority: "HIGH",
      confidential: true,
      assignedUserId: null,
      dueAt: null,
      payload: { description: "Set A Paper" },
      version: 1,
      actorUserId: "u-teacher",
      createdAt: "2027-02-01T10:00:00Z",
      updatedAt: "2027-02-01T10:00:00Z",
    },
  ],
  employeeSelfSummary: { id: "emp-1", employeeCode: "EC-001", displayName: "Dr. Kavita Rao", status: "ACTIVE" },
};

describe("Phase 13 Examination Controller Mobile Workspace", () => {
  let root: ReturnType<typeof createRoot> | null = null;
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    useAuthStore.setState({ bootstrap: makeControllerBootstrap() } as never);
    fetchStub.mockImplementation(async (input) => {
      const url = String(input);
      let data: unknown = mockWorkspace;
      if (url.includes("/halls")) {
        data = {
          schedules: mockWorkspace.todaySchedules,
          rooms: [{ id: "r1", examCapacity: 30, rowsCount: 3, columnsCount: 4, isAvailableForExam: true, classroom: { name: "Hall A", code: "HA" } }],
          classrooms: [],
          invigilators: [{ id: "inv-1", dutyRole: "CHIEF", status: "ASSIGNED", employee: { displayName: "R. Verma", employeeCode: "T-09" }, room: { classroom: { name: "Hall A" } } }],
          employees: [{ id: "emp-2", displayName: "S. Iyer", employeeCode: "T-12" }],
          admitCards: [{ id: "ac-1", cardNumber: "AC-2027-0001", revokedAt: null, student: { preferredDisplayName: "Aarav", admissionNumber: "ADM-1" }, candidate: { examRollNumber: "001" } }],
          seats: [{ id: "seat-1", roomId: "r1", seatCode: "HA-R1C1", rowIndex: 1, colIndex: 1, candidate: { examRollNumber: "001" }, student: { preferredDisplayName: "Aarav" } }],
        };
      } else if (url.includes("/creation-options")) {
        data = {
          branches: [{ id: "b-1", name: "Main Campus" }],
          sessions: [{ id: "s-1", name: "2026-27" }],
          examinationTypes: [{ id: "t-1", name: "Annual Exam" }],
          classes: [{ id: "c-1", name: "Class 10" }],
          subjects: [{ id: "sub-1", name: "Mathematics", code: "MAT" }],
        };
      } else if (url.includes("/marks")) {
        data = { entries: [], submissions: [] };
      } else if (url.includes("/analytics")) {
        data = { passPercentage: 92.5, totalStudents: 45, subjectMetrics: [{ label: "MAT", averagePct: 81 }] };
      } else if (url.includes("/corrections")) {
        data = { corrections: [] };
      } else if (url.includes("/rechecking")) {
        data = { applications: [{ id: "rc-1", status: "SUBMITTED", reason: "Verify Q4 total" }] };
      } else if (url.includes("/grading-scales")) {
        data = { scales: [{}] };
      } else if (url.includes("/report-cards")) {
        data = { reportCards: [], templates: [] };
      } else if (url.includes("/supplementary") || url.includes("/promotions")) {
        data = { records: [], recommendations: [] };
      }
      return new Response(JSON.stringify({ ok: true, data }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
  });

  afterEach(async () => {
    await act(async () => {
      root?.unmount();
    });
    container.remove();
    vi.clearAllMocks();
  });

  function renderMobile(node: React.ReactElement) {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return act(async () => {
      root = createRoot(container);
      root.render(
        <QueryClientProvider client={qc}>
          <AppThemeProvider>
            <AppLocalizationProvider userLanguage={null}>{node}</AppLocalizationProvider>
          </AppThemeProvider>
        </QueryClientProvider>,
      );
    });
  }

  it("enforces 5-tab controller navigation, role routing & RBAC denial across restricted roles", () => {
    expect(TARGET_12_ROLE_REGISTRY.EXAMINATION_CONTROLLER.bottomTabs).toHaveLength(5);
    expect(homeRouteForRole("ADMIN", makeControllerBootstrap())).toBe("/(roles)/exams");
    expect(isRouteAuthorizedForSession("/(roles)/exams", makeControllerBootstrap(), "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(roles)/exams-marks", makeControllerBootstrap(), "ADMIN")).toBe(true);

    const teacher = { ...makeControllerBootstrap(), workspaces: { ...makeControllerBootstrap().workspaces, availableRoles: ["TEACHER"], activeRole: "TEACHER", roleKeys: ["TEACHER"] } } as MobileBootstrapPayload;
    expect(isRouteAuthorizedForSession("/(roles)/exams", teacher, "TEACHER")).toBe(false);
  });

  it("renders dashboard cards, academic readiness, alerts, bilingual switcher & 5 bottom tabs", async () => {
    await renderMobile(<ExamHomeScreen />);
    const queries = getQueriesForElement(container);
    await waitFor(() => expect(queries.getByText(/Examination Control Desk/)).toBeTruthy());
    expect(queries.getByText(/Shortfall of 5 exam seat/)).toBeTruthy();
    expect(queries.getByText("Home")).toBeTruthy();
    expect(queries.getByText("Exams")).toBeTruthy();
    expect(queries.getByText("Marks")).toBeTruthy();
    expect(queries.getByText("Results")).toBeTruthy();
    expect(queries.getByText("More")).toBeTruthy();

    // Switch EN -> HI
    fireEvent.click(queries.getByLabelText("Toggle language"));
    await waitFor(() => expect(queries.getByText(/परीक्षा नियंत्रण कक्ष/)).toBeTruthy());
  });

  it("renders Planning, Halls/Seating, Confidential Question Papers, Marks, Results & More screens", async () => {
    for (const element of [
      <ExamPlanningScreen key="list" mode="list" />,
      <ExamCandidatesHallsScreen key="halls" mode="halls" />,
      <ExamPapersDocsScreen key="papers" mode="papers" />,
      <ExamMarksModuleScreen key="marks" mode="entry" />,
      <ExamResultsModuleScreen key="results" mode="results" />,
      <ExamMoreAndAccountScreen key="more" mode="more" />,
    ]) {
      await renderMobile(element);
      expect(container.textContent?.length).toBeGreaterThan(20);
    }
  });

  it("blocks restricted actions offline while safely queueing field attendance & incident drafts", async () => {
    expect(() => assertExamOfflineActionAllowed("RESULT_PUBLISH")).toThrow(/online/);
    expect(() => assertExamOfflineActionAllowed("QUESTION_PAPER_APPROVE")).toThrow(/online/);
    expect(() => assertExamOfflineActionAllowed("MARKS_LOCK")).toThrow(/online/);

    const saved = await queueExamDraft({
      scope: "s1:u1",
      actionType: "EXAM_ATTENDANCE_DRAFT",
      examinationId: "10000000-0000-4000-8000-000000000001",
      title: "Room 101 Exam Roll Attendance",
      payload: { examinationId: "10000000-0000-4000-8000-000000000001", scheduleId: "10000000-0000-4000-8000-000000000002", records: [{ studentId: "10000000-0000-4000-8000-000000000003", status: "PRESENT" }] },
    });
    expect(saved.draft.status).toBe("PENDING_SYNC");
    const list = await loadExamDrafts("s1:u1");
    expect(list.length).toBeGreaterThanOrEqual(1);
  });
});
