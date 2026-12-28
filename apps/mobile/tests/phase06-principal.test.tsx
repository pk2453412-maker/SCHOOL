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
    throw new Error(`Unmocked fetch in Phase 06 test: ${String(input)}`);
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
import { PRINCIPAL_LIGHT_PALETTE } from "@/features/principal/PrincipalTheme";
import { homeRouteForRole } from "@/features/workspace/role-routes";
import { isRouteAuthorizedForSession } from "@/navigation/route-policy";
import { useAuthStore } from "@/stores/auth.store";
import { AppThemeProvider } from "@/theme/ThemeProvider";
import PrincipalLayout from "../app/(principal)/_layout";
import PrincipalDashboardScreen from "../app/(principal)/index";
import PrincipalApprovalsScreen from "../app/(principal)/approvals";
import PrincipalSyllabusScreen from "../app/(principal)/syllabus";
import PrincipalMoreScreen from "../app/(principal)/more";
import AcademicsHomeworkAndPlansScreen from "../app/(leadership)/academics/homework-plans";

function makePrincipalBootstrap(withEmployee = false): MobileBootstrapPayload {
  return {
    user: {
      id: "pr-1",
      fullName: "Dr. Kavita Principal",
      email: "principal@sunrise-demo.local",
      initials: "KP",
      twoFactorVerified: true,
      requiresTwoFactor: false,
      sessionId: "sess-p-1",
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
      canViewAllBranches: true,
    },
    academicSession: {
      currentSession: { id: "as-1", name: "2026-2027", isCurrent: true },
      availableSessions: [{ id: "as-1", name: "2026-2027", isCurrent: true }],
      isHistorical: false,
      isLocked: false,
    },
    workspaces: {
      schools: [],
      availableRoles: ["ADMIN"],
      roleKeys: ["PRINCIPAL"],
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
        employee: withEmployee
          ? { id: "emp-p-1", employeeCode: "EMP-P", isTeacher: false, isClassTeacher: false }
          : null,
        children: [],
      },
    },
    capabilities: {
      permissions: [
        "school.dashboard.view",
        "students.view",
        "employees.view",
        "academics.view",
        "timetable.view",
        "timetable.manage_substitutions",
        "attendance.view",
        "leave.view",
        "leave.approve",
        "school.exams.view",
        "school.exams.results.approve",
        "school.exams.results.publish",
        "school.lms.view",
        "school.lms.lesson_plans.approve",
        "homework.view",
        "school.reports.view",
        "school.calendar.view",
        "notices.view",
      ],
      enabledFeatures: [
        "student-management",
        "timetable",
        "attendance",
        "academics",
        "examinations",
        "lms",
        "advanced-reports",
        "mobile-app",
      ],
      mobilePolicy: { offlineDraftsEnabled: true, biometricLockAllowed: true },
    },
    unreadNotificationCount: 1,
  } as unknown as MobileBootstrapPayload;
}

const mountedRoots: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

function renderPrincipal(node: React.ReactElement, language: "en" | "hi" = "en") {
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
  useAuthStore.getState().setAccessToken("tok-pr");
  useAuthStore.getState().setBootstrap(makePrincipalBootstrap(false));
  useAuthStore.getState().setActiveRole("ADMIN");
});

afterEach(() => {
  while (mountedRoots.length > 0) {
    const item = mountedRoots.pop()!;
    act(() => item.root.unmount());
    item.container.remove();
  }
});

describe("Phase 06 — Complete Principal Premium Mobile Workspace", () => {
  it("routes PRINCIPAL to /(principal) and gates /(principal)/people and /syllabus", () => {
    const pr = makePrincipalBootstrap();
    expect(homeRouteForRole("ADMIN", pr)).toBe("/(principal)");
    expect(isRouteAuthorizedForSession("/(principal)/people", pr, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(principal)/syllabus", pr, "ADMIN")).toBe(true);
    expect(isRouteAuthorizedForSession("/(principal)/portal-pages", pr, "ADMIN")).toBe(true);

    const teacher = makePrincipalBootstrap();
    teacher.workspaces.availableRoles = ["TEACHER"];
    teacher.workspaces.roleKeys = ["TEACHER"];
    expect(isRouteAuthorizedForSession("/(principal)/people", teacher, "TEACHER")).toBe(false);
    expect(isRouteAuthorizedForSession("/(principal)/syllabus", teacher, "TEACHER")).toBe(false);
    expect(isRouteAuthorizedForSession("/(principal)/portal-pages", teacher, "TEACHER")).toBe(false);
  });

  it("renders exactly 5 bottom tabs (Home, Students, Approvals, Reports, More) in EN and HI", () => {
    expect(PRINCIPAL_LIGHT_PALETTE.background).toBe("#F6F7F2");
    expect(PRINCIPAL_LIGHT_PALETTE.primary).toBe("#12634F");
    expect(PRINCIPAL_LIGHT_PALETTE.textPrimary).toBe("#152D26");

    const en = renderPrincipal(<PrincipalLayout />, "en");
    expect(
      Array.from(en.container.querySelectorAll("[data-tab-hidden='false']")).map((el) =>
        el.getAttribute("data-tab-title"),
      ),
    ).toEqual(["Home", "Students", "Approvals", "Reports", "More"]);
    expect(
      Array.from(en.container.querySelectorAll("[data-tab-hidden='true']")).map((el) =>
        el.getAttribute("data-tab-name"),
      ),
    ).toEqual(["academics", "syllabus", "portal-pages"]);

    const hi = renderPrincipal(<PrincipalLayout />, "hi");
    expect(
      Array.from(hi.container.querySelectorAll("[data-tab-hidden='false']")).map((el) =>
        el.getAttribute("data-tab-title"),
      ),
    ).toEqual(["होम", "छात्र", "स्वीकृतियाँ", "रिपोर्ट", "अधिक"]);
  });

  it("renders Principal Dashboard with Academic Progress, absent teachers & upcoming exams", async () => {
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/mobile/dashboards/principal")) {
        return Response.json({
          data: {
            dashboard: {
              widgets: [
                { widgetKey: "students.active_total", metric: { status: "AVAILABLE", value: 1240, displayValue: "1,240" } },
                { widgetKey: "hr.teacher_count", metric: { status: "AVAILABLE", value: 76, displayValue: "76" } },
                { widgetKey: "hr.employee_count", metric: { status: "AVAILABLE", value: 94, displayValue: "94" } },
              ],
            },
            attendanceSummary: { studentAttendance: { presentCount: 790, absentCount: 50, totalRecords: 840, percentage: { status: "AVAILABLE", percentage: 94.05, unmarkedDays: 0 } } },
            scheduledClassesToday: 18,
            absentTeachersCount: 2,
            uncoveredSlotsCount: 1,
            absentTeachers: [{ displayName: "Mr. Verma", status: "PAID_LEAVE" }],
            upcomingExams: [{ id: "ex-1", name: "Term 2 Assessment", status: "SCHEDULED", startDate: "2027-01-15" }],
            upcomingEventsCount: 4,
            homeworkCount: 11,
            pendingLessonPlansCount: 3,
            workloadSummary: { teacherCount: 42, overloadedTeachers: 1 },
            pendingApprovalsCount: 5,
            pendingApprovals: [],
            announcements: [],
          },
        });
      }
      throw new Error(`Unexpected fetch: ${url.pathname}`);
    });

    const tree = renderPrincipal(<PrincipalDashboardScreen />);
    await waitFor(() => expect(tree.getByText("94.05%")).toBeTruthy());
    expect(tree.getByText("Academic Progress")).toBeTruthy();
    expect(tree.getByText("Mr. Verma")).toBeTruthy();
    expect(tree.getByText("Term 2 Assessment")).toBeTruthy();
    expect(tree.getByText("11")).toBeTruthy();
    expect(tree.getByText("School Overview")).toBeTruthy();
    expect(tree.getByText("Student attendance")).toBeTruthy();
    expect(tree.getByText("Action centre")).toBeTruthy();
    expect(tree.getByText("Quick access")).toBeTruthy();
    expect(tree.getByText("790")).toBeTruthy();
    expect(tree.getByText("50")).toBeTruthy();
    expect(tree.queryByText("Fees collected")).toBeNull();
    expect(tree.getAllByText("1,240")).toHaveLength(2);
    expect(tree.getAllByText("76")).toHaveLength(2);
    expect(tree.getByText("94")).toBeTruthy();
    expect(tree.getByText("Main Campus · Dr. Kavita Principal")).toBeTruthy();
    await act(async () => {
      fireEvent.click(tree.getByRole("button", { name: "Quick access, View all" }));
    });
    expect(tree.getByText("Syllabus Progress")).toBeTruthy();
    await act(async () => { fireEvent.click(tree.getByText("Show less")); });
    expect(tree.queryByText("Syllabus Progress")).toBeNull();
    await act(async () => { fireEvent.click(tree.getByText("Sunrise Public School")); });
    expect(tree.getByText("Current session")).toBeTruthy();
  });

  it("shows the authorized finance card and localized Android dashboard headings", async () => {
    const principal = makePrincipalBootstrap();
    principal.capabilities.permissions.push("school.finance.dashboard.view");
    principal.capabilities.enabledFeatures.push("fees");
    useAuthStore.getState().setBootstrap(principal);
    fetchStub.mockImplementation(async (input) => Response.json({
      data: String(input).includes("/finance/") ? { collectionPercentage: 82 } : {},
    }));
    const tree = renderPrincipal(<PrincipalDashboardScreen />, "hi");
    await waitFor(() => expect(tree.getByText("कार्य केंद्र")).toBeTruthy());
    expect(tree.getByText("छात्र उपस्थिति")).toBeTruthy();
    expect(tree.getByText("त्वरित पहुँच")).toBeTruthy();
    await waitFor(() => expect(tree.getAllByText("82%").length).toBeGreaterThan(0));
  });

  it.each([
    [{ status: "AVAILABLE", percentage: 75 }, "75%"],
    [{ status: "AVAILABLE", percentage: 0 }, "0%"],
    [{ status: "UNAVAILABLE", unmarkedDays: 2 }, "2 unmarked"],
    [{ value: 93.8 }, "93.8%"],
  ] as const)("uses policy attendance instead of headcounts: %j", async (percentage, label) => {
    fetchStub.mockImplementation(async () => Response.json({ data: {
      attendanceSummary: { studentAttendance: { totalRecords: 2, presentCount: 1, percentage } },
    } }));
    const tree = renderPrincipal(<PrincipalDashboardScreen />);
    await waitFor(() => expect(tree.getAllByText(label).length).toBeGreaterThan(0));
    expect(tree.queryByText("1/2")).toBeNull();
  });

  it("shows only decisions in Principal approvals, leaving general work in My Tasks", async () => {
    fetchStub.mockImplementation(async (input) => {
      const path = new URL(String(input)).pathname;
      const items = path.endsWith("/tasks") ? [
        { id: "support", category: "SUPPORT_RESPONSE", title: "Reply to ticket" },
        { id: "setup", category: "SCHOOL_SETUP", title: "Finish setup" },
        { id: "cms:1", category: "CMS_APPROVAL", title: "Review circular" },
        { id: "leave-app:1", category: "LEAVE_APPROVAL", title: "Duplicate leave" },
      ] : path.endsWith("/leave/applications") ? [
        { id: "1", status: "SUBMITTED", applicantName: "R. Sharma", startDate: "2026-07-15", endDate: "2026-07-16" },
      ] : [];
      return Response.json({ data: { items } });
    });
    const tree = renderPrincipal(<PrincipalApprovalsScreen />);
    await waitFor(() => expect(tree.getByText("Review circular")).toBeTruthy());
    expect(tree.getByText("R. Sharma")).toBeTruthy();
    expect(tree.queryByText("Reply to ticket")).toBeNull();
    expect(tree.queryByText("Finish setup")).toBeNull();
    expect(tree.queryByText("Duplicate leave")).toBeNull();
  });

  it("renders Syllabus Progress and supports Lesson Plan REQUEST_CHANGES with comments", async () => {
    let reviewPayload: Record<string, unknown> | null = null;
    fetchStub.mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/lms/syllabus")) {
        return Response.json({
          data: {
            syllabuses: [
              { id: "sy-1", title: "Physics Class 10", className: "Grade 10", subjectName: "Physics", completionPercent: 82.4, chapters: [{ id: "c1" }, { id: "c2" }] },
            ],
          },
        });
      }
      if (url.pathname.includes("/lms/lesson-plans/lp-1/review")) {
        reviewPayload = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        return Response.json({ data: { lessonPlan: { id: "lp-1", status: "REVISION_REQUESTED" } } });
      }
      if (url.pathname.includes("/lms/lesson-plans")) {
        return Response.json({
          data: {
            lessonPlans: [
              { id: "lp-1", title: "Optics Week 3", className: "Grade 10", subjectName: "Physics", teacherName: "Ms. Nair", status: "SUBMITTED" },
            ],
          },
        });
      }
      throw new Error(`Unexpected fetch: ${url.pathname}`);
    });

    const syTree = renderPrincipal(<PrincipalSyllabusScreen />);
    await waitFor(() => expect(syTree.getByText("Physics Class 10")).toBeTruthy());
    expect(syTree.getByText("82%")).toBeTruthy();

    const lpTree = renderPrincipal(<AcademicsHomeworkAndPlansScreen />);
    await waitFor(() => expect(lpTree.getByText("Optics Week 3")).toBeTruthy());
    await act(async () => {
      fireEvent.click(lpTree.getByRole("button", { name: "Revise" }));
    });
    await waitFor(() => expect(lpTree.getByText("Request Lesson Plan Revision")).toBeTruthy());
    await act(async () => {
      fireEvent.change(lpTree.getByPlaceholderText("Explain adjustments needed..."), {
        target: { value: "Add lab safety objective" },
      });
    });
    await act(async () => {
      fireEvent.click(lpTree.getByRole("button", { name: "Send Revision Request" }));
    });
    await waitFor(() => expect(reviewPayload).not.toBeNull());
    expect(reviewPayload).toEqual({
      action: "REQUEST_CHANGES",
      comments: "Add lab safety objective",
    });
  });

  it("gates My Workspace cleanly on PrincipalMoreScreen", () => {
    const noEmp = renderPrincipal(<PrincipalMoreScreen />);
    expect(noEmp.queryByText("My Payslips")).toBeNull();

    useAuthStore.getState().setBootstrap(makePrincipalBootstrap(true));
    const withEmp = renderPrincipal(<PrincipalMoreScreen />);
    expect(withEmp.getByText("My Payslips")).toBeTruthy();
  });
});
