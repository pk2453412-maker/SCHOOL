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
    throw new Error(`Unmocked fetch in Phase 03 test: ${String(input)}`);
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
import { isRouteAuthorizedForSession } from "@/navigation/route-policy";
import { useAuthStore } from "@/stores/auth.store";
import { AppThemeProvider } from "@/theme/ThemeProvider";
import AdminTabsLayout from "../app/(admin)/_layout";
import SchoolAdminOverviewScreen from "../app/(admin)/index";
import AdminManageScreen from "../app/(admin)/manage";
import AdminMoreScreen from "../app/(admin)/more";
import StudentPromotionsScreen from "../app/(leadership)/students/promotions";
import AcademicSessionsScreen from "../app/(leadership)/academics/sessions";

function makeSchoolAdminBootstrap(withEmployee = false): MobileBootstrapPayload {
  return {
    user: {
      id: "admin-1",
      fullName: "Meera Admin",
      email: "admin@sunrise-demo.local",
      initials: "MA",
      twoFactorVerified: true,
      requiresTwoFactor: false,
      sessionId: "sess-a-1",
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
      authorizedBranches: [
        { id: "br-1", name: "Main Campus", code: "MAIN" },
        { id: "br-2", name: "North Campus", code: "NORTH" },
      ],
      canSwitchBranch: true,
      canViewAllBranches: true,
    },
    academicSession: {
      currentSession: { id: "as-1", name: "2026-2027", isCurrent: true },
      availableSessions: [
        { id: "as-1", name: "2026-2027", isCurrent: true },
        { id: "as-2", name: "2027-2028", isCurrent: false },
      ],
      isHistorical: false,
      isLocked: false,
    },
    workspaces: {
      schools: [],
      availableRoles: ["ADMIN"],
      roleKeys: ["SCHOOL_ADMIN"],
      roleNames: ["School Admin"],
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
          ? { id: "emp-a-1", employeeCode: "EMP-100", isTeacher: false, isClassTeacher: false }
          : null,
        children: [],
      },
    },
    capabilities: {
      permissions: [
        "school.view",
        "school.dashboard.view",
        "students.view",
        "students.create",
        "students.generate_id_card",
        "students.issue_certificate",
        "guardians.view",
        "employees.view",
        "hr.view",
        "hr.reports.view",
        "hr.onboarding.manage",
        "admissions.view",
        "school.admission_applications.view",
        "academics.view",
        "academics.assign_teachers",
        "academic_sessions.view",
        "academic_sessions.create",
        "academic_sessions.update",
        "timetable.view",
        "timetable.manage_substitutions",
        "attendance.view",
        "attendance.mark",
        "leave.view",
        "leave.approve",
        "school.finance.dashboard.view",
        "school.fees.collect",
        "school.reports.view",
        "calendar.view",
        "notices.view",
      ],
      enabledFeatures: [
        "student-management",
        "timetable",
        "fees",
        "admissions",
        "attendance",
        "academics",
        "mobile-app",
      ],
      mobilePolicy: { offlineDraftsEnabled: true, biometricLockAllowed: true },
    },
    unreadNotificationCount: 3,
  } as unknown as MobileBootstrapPayload;
}

const mountedRoots: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

function renderAdmin(node: React.ReactElement, language: "en" | "hi" = "en") {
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
  useAuthStore.getState().setAccessToken("tok-admin");
  useAuthStore.getState().setBootstrap(makeSchoolAdminBootstrap(false));
  useAuthStore.getState().setActiveRole("ADMIN");
});

afterEach(() => {
  while (mountedRoots.length > 0) {
    const item = mountedRoots.pop()!;
    act(() => item.root.unmount());
    item.container.remove();
  }
});

describe("Phase 03 — School Admin Mobile Workspace (Part 1)", () => {
  it("routes SCHOOL_ADMIN to /(admin) and protects /(admin)/manage from non-admin roles", () => {
    const admin = makeSchoolAdminBootstrap(false);
    expect(homeRouteForRole("ADMIN", admin)).toBe("/(admin)");
    expect(isRouteAuthorizedForSession("/(admin)/manage", admin, "ADMIN")).toBe(true);

    const teacher = makeSchoolAdminBootstrap(false);
    teacher.workspaces.availableRoles = ["TEACHER"];
    teacher.workspaces.roleKeys = ["TEACHER"];
    expect(isRouteAuthorizedForSession("/(admin)/manage", teacher, "TEACHER")).toBe(false);

    const student = makeSchoolAdminBootstrap(false);
    student.workspaces.availableRoles = ["STUDENT"];
    student.workspaces.roleKeys = ["STUDENT"];
    expect(isRouteAuthorizedForSession("/(admin)/manage", student, "STUDENT")).toBe(false);
  });

  it("renders exactly 5 bottom tabs (Home, People, Manage, Approvals, More) in EN and HI", () => {
    const en = renderAdmin(<AdminTabsLayout />, "en");
    expect(
      Array.from(en.container.querySelectorAll("[data-tab-hidden='false']")).map((el) =>
        el.getAttribute("data-tab-title"),
      ),
    ).toEqual(["Home", "People", "Manage", "Approvals", "More"]);
    expect(
      Array.from(en.container.querySelectorAll("[data-tab-hidden='true']")).map((el) =>
        el.getAttribute("data-tab-name"),
      ),
    ).toEqual(["reports", "operations", "role-workspace"]);

    const hi = renderAdmin(<AdminTabsLayout />, "hi");
    expect(
      Array.from(hi.container.querySelectorAll("[data-tab-hidden='false']")).map((el) =>
        el.getAttribute("data-tab-title"),
      ),
    ).toEqual(["होम", "लोग", "प्रबंधन", "स्वीकृतियाँ", "अधिक"]);
  });

  it("renders Dashboard with Hermes-safe BigInt money, real schedule, attendance & activity summary", async () => {
    fetchStub.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/mobile/dashboards/admin")) {
        return Response.json({
          data: {
            dashboard: {
              widgets: [
                { widgetKey: "students.active_total", metric: { status: "AVAILABLE", value: 912 } },
                { widgetKey: "hr.teacher_count", metric: { status: "AVAILABLE", value: 58 } },
                { widgetKey: "admissions.application_count", metric: { status: "AVAILABLE", value: 14 } },
              ],
            },
            attendanceSummary: { studentAttendance: { percentage: { value: 94.2 }, presentCount: 859, totalRecords: 912 } },
            financeSummary: {
              currency: "INR",
              feesCollectedThisMonthMinor: "12500000",
              totalOutstandingMinor: "3200000",
            },
            pendingApprovalsCount: 6,
            pendingApprovals: [],
            announcements: [{ id: "an-1", title: "PTM Saturday", summary: "Class 1-10" }],
          },
        });
      }
      if (url.pathname.includes("/attendance/dashboard")) {
        return Response.json({
          data: {
            targetDate: "2026-12-22",
            studentAttendance: { totalRecords: 912, presentCount: 859, absentCount: 53, percentage: { value: 94.2 } },
            staffAttendance: { totalRecords: 58, presentCount: 55, absentCount: 3 },
          },
        });
      }
      if (url.pathname.includes("/timetables/daily")) {
        return Response.json({
          data: {
            dateIso: "2026-12-22",
            slots: [
              {
                id: "sl-1",
                start_time: "09:00",
                end_time: "09:45",
                subject_name: "Physics",
                class_name: "Grade 10",
                section_name: "A",
                teacher_name: "R. Sharma",
                room_code: "LAB-1",
                activeOverride: { substitute_teacher_name: "K. Verma", override_type: "SUBSTITUTE_TEACHER" },
              },
            ],
          },
        });
      }
      if (url.pathname.includes("/hr/reports")) {
        return Response.json({ data: { expiringContracts: [{ id: "c1" }], pendingDocumentVerifications: 2 } });
      }
      if (url.pathname.includes("/school/activity")) {
        return Response.json({
          data: {
            items: [
              {
                id: "ac-1",
                action: "STUDENT_ADMITTED",
                summary: "Admitted Aarav Verma to Grade 8",
                actorName: "Meera Admin",
                branchName: "Main Campus",
                createdAt: "2026-12-22T06:00:00.000Z",
              },
            ],
          },
        });
      }
      throw new Error(`Unexpected fetch: ${url.pathname}`);
    });

    const tree = renderAdmin(<SchoolAdminOverviewScreen />);
    await waitFor(() => expect(tree.getByText("912")).toBeTruthy());
    expect(tree.getByText("58")).toBeTruthy();
    expect(tree.getByText("₹1,25,000")).toBeTruthy();
    expect(tree.getByText("94%")).toBeTruthy();
    expect(tree.getByText("Admitted Aarav Verma to Grade 8")).toBeTruthy();
    expect(tree.getByText("Physics • Grade 10 A")).toBeTruthy();
  });

  it("renders Manage tab sections and More tab Phase 3/4 separation + conditional My Workspace", () => {
    const manageTree = renderAdmin(<AdminManageScreen />);
    expect(manageTree.getByText("Academic Sessions")).toBeTruthy();
    expect(manageTree.getByText("Teacher Allocation")).toBeTruthy();
    expect(manageTree.getByText("Student Promotions")).toBeTruthy();
    expect(manageTree.getByText("Bulk Import & Export")).toBeTruthy();

    const moreNoEmp = renderAdmin(<AdminMoreScreen />);
    expect(moreNoEmp.getByText("School Administration")).toBeTruthy();
    expect(moreNoEmp.queryByText("My Payslips")).toBeNull();

    useAuthStore.getState().setBootstrap(makeSchoolAdminBootstrap(true));
    const moreWithEmp = renderAdmin(<AdminMoreScreen />);
    expect(moreWithEmp.getByText("My Payslips")).toBeTruthy();
  });

  it("loads Academic Sessions and Student Promotion preview + execute workflow", async () => {
    let executedPayload: Record<string, unknown> | null = null;
    fetchStub.mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/settings/academic-sessions")) {
        return Response.json({
          data: {
            sessions: [
              { id: "11111111-1111-4111-8111-111111111111", code: "2026-27", name: "2026-2027", startDate: "2026-04-01", endDate: "2027-03-31", isCurrent: true, isLocked: false },
              { id: "22222222-2222-4222-8222-222222222222", code: "2027-28", name: "2027-2028", startDate: "2027-04-01", endDate: "2028-03-31", isCurrent: false, isLocked: false },
            ],
          },
        });
      }
      if (url.pathname.includes("/academics/classes")) {
        return Response.json({ data: [{ id: "cls-1", name: "Grade 7", code: "G7", branch_id: "br-1", academic_session_id: "as-1", branch_name: "Main", grade_name: "7", sectionCount: 1, enrolledCount: 1, max_capacity: 40, status: "ACTIVE" }] });
      }
      if (url.pathname.includes("/promotions/preview")) {
        return Response.json({
          data: {
            candidates: [
              { studentId: "stu-1", studentName: "Ananya Rao", admissionNumber: "ADM-101", eligible: true },
              { studentId: "stu-2", studentName: "Rohan Das", admissionNumber: "ADM-102", eligible: false, reason: "Already enrolled" },
            ],
          },
        });
      }
      if (url.pathname.includes("/promotions/execute")) {
        executedPayload = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        return Response.json({ data: { processedCount: 1 } });
      }
      throw new Error(`Unexpected fetch: ${url.pathname}`);
    });

    const sessTree = renderAdmin(<AcademicSessionsScreen />);
    await waitFor(() => expect(sessTree.getByText("2026-2027")).toBeTruthy());
    expect(sessTree.getByText("CURRENT")).toBeTruthy();

    const promoTree = renderAdmin(<StudentPromotionsScreen />);
    await waitFor(() => expect(promoTree.getAllByText("2026-2027").length).toBeGreaterThanOrEqual(1));
    await act(async () => {
      fireEvent.click(promoTree.getAllByText("2026-2027")[0]!);
    });
    await act(async () => {
      fireEvent.click(promoTree.getAllByText("2027-2028")[1]!);
      fireEvent.change(promoTree.getByPlaceholderText("e.g. Grade 7"), { target: { value: "Grade 7" } });
      fireEvent.change(promoTree.getByPlaceholderText("e.g. Grade 8"), { target: { value: "Grade 8" } });
    });
    await act(async () => {
      fireEvent.click(promoTree.getByRole("button", { name: "Preview" }));
    });
    await waitFor(() => expect(promoTree.getByText("Ananya Rao")).toBeTruthy());
    expect(promoTree.getByText("SKIP")).toBeTruthy();
    await act(async () => {
      fireEvent.click(promoTree.getByRole("button", { name: "Execute (1)" }));
    });
    await waitFor(() => expect(promoTree.getByText("Confirm Bulk Promotion")).toBeTruthy());
    await act(async () => {
      fireEvent.click(promoTree.getByRole("button", { name: "Confirm" }));
    });
    await waitFor(() => expect(executedPayload).not.toBeNull());
    expect(Array.isArray(executedPayload!["decisions"])).toBe(true);
  });
});
