import { describe, expect, it } from "vitest";
import {
  DEFAULT_STUDENT_CAPABILITIES,
  isStudentNavItemActive,
  isStudentOnlyActor,
  resolveStudentNavigationGroups,
  resolveStudentPageTitle,
} from "../student-portal/student-portal-config";
import { classifyAssignmentStatus } from "../student-portal/StudentDashboardWidgets";
import { resolveAuthorizedERPNavigation } from "@/features/navigation/erp-module-registry";
import { defaultRoleTemplates } from "@arclivo/permissions";
import { getDashboardPresetDefinition } from "@/features/dashboard-widgets/dashboard-presets";

describe("Student Portal 2.0 role & navigation architecture", () => {
  it("identifies student-only actors accurately without matching staff, admin, or parent roles", () => {
    expect(isStudentOnlyActor(["STUDENT"], "STUDENT")).toBe(true);
    expect(isStudentOnlyActor(["student"], null)).toBe(true);
    expect(isStudentOnlyActor([], "STUDENT")).toBe(true);

    expect(isStudentOnlyActor(["SCHOOL_ADMIN"], "STAFF")).toBe(false);
    expect(isStudentOnlyActor(["PRINCIPAL"], "STAFF")).toBe(false);
    expect(isStudentOnlyActor(["TEACHER"], "STAFF")).toBe(false);
    expect(isStudentOnlyActor(["PARENT"], "PARENT")).toBe(false);
    expect(isStudentOnlyActor(["STUDENT", "TEACHER"], "STAFF")).toBe(false);
    expect(isStudentOnlyActor(["STUDENT", "SCHOOL_ADMIN"], "STAFF")).toBe(false);
  });

  it("removes Setup progress, School profile, and Branding from non-admin ERP navigation", () => {
    const studentTemplate = defaultRoleTemplates.find((r) => r.key === "STUDENT");
    expect(studentTemplate).toBeDefined();
    const studentPerms = new Set(studentTemplate!.permissions.map((p) => p.permissionKey));

    const resolved = resolveAuthorizedERPNavigation({
      schoolStatus: "ACTIVE",
      permissions: studentPerms,
      enabledFeatures: new Set(),
    });
    const hrefs = resolved.sections.flatMap((s) => s.items.map((i) => i.href));
    expect(hrefs).not.toContain("/portal/setup");
    expect(hrefs).not.toContain("/portal/settings/school");
    expect(hrefs).not.toContain("/portal/settings/branding");

    const adminResolved = resolveAuthorizedERPNavigation({
      schoolStatus: "ACTIVE",
      permissions: new Set(["school.view", "settings.view", "school.dashboard.view"]),
      enabledFeatures: new Set(),
    });
    const adminHrefs = adminResolved.sections.flatMap((s) => s.items.map((i) => i.href));
    expect(adminHrefs).toContain("/portal/setup");
    expect(adminHrefs).toContain("/portal/settings/school");
    expect(adminHrefs).toContain("/portal/settings/branding");
  });

  it("replaces Student Portal Preview preset label with Student Learning Workspace", () => {
    const preset = getDashboardPresetDefinition("STUDENT");
    expect(preset.label).toBe("Student Learning Workspace");
    expect(preset.label.toLowerCase()).not.toContain("preview");
    expect(preset.widgets.some((w) => w.widgetKey === "school.profile_overview")).toBe(false);
  });

  it("filters conditional student service modules based on real capabilities", () => {
    const baseGroups = resolveStudentNavigationGroups(DEFAULT_STUDENT_CAPABILITIES);
    const baseKeys = baseGroups.flatMap((g) => g.items.map((i) => i.key));

    expect(baseKeys).toContain("dashboard");
    expect(baseKeys).toContain("calendar");
    expect(baseKeys).toContain("notifications");
    expect(baseKeys).toContain("timetable");
    expect(baseKeys).toContain("subjects");
    expect(baseKeys).not.toContain("homework");
    expect(baseKeys).toContain("learning");
    expect(baseKeys).not.toContain("examinations");
    expect(baseKeys).not.toContain("results");
    expect(baseKeys).toContain("attendance");
    expect(baseKeys).toContain("documents");
    expect(baseKeys).toContain("requests");
    expect(baseKeys).toContain("profile");
    expect(baseKeys).toContain("settings");
    expect(baseKeys).toContain("help");

    expect(baseKeys).not.toContain("fees");
    expect(baseKeys).not.toContain("library");
    expect(baseKeys).not.toContain("transport");
    expect(baseKeys).not.toContain("hostel");

    const fullGroups = resolveStudentNavigationGroups({
      canViewHomework: true,
      canViewResults: true,
      canViewExams: true,
      canViewFees: true,
      hasLibrary: true,
      hasTransport: true,
      hasHostel: true,
      hasDocuments: true,
    });
    const fullKeys = fullGroups.flatMap((g) => g.items.map((i) => i.key));
    expect(fullKeys).toEqual(expect.arrayContaining(["homework", "results", "examinations"]));
    expect(fullKeys).toContain("fees");
    expect(fullKeys).toContain("library");
    expect(fullKeys).toContain("transport");
    expect(fullKeys).toContain("hostel");
  });

  it("computes active nav items and page titles accurately", () => {
    const dashboardItem = {
      key: "dashboard",
      label: "Dashboard",
      href: "/portal/student",
      icon: "dashboard" as const,
      group: "workspace" as const,
      exact: true,
      keywords: [],
    };
    expect(isStudentNavItemActive(dashboardItem, "/portal/student")).toBe(true);
    expect(isStudentNavItemActive(dashboardItem, "/portal/student/timetable")).toBe(false);

    const examsItem = {
      key: "examinations",
      label: "Examinations",
      href: "/portal/student/examinations",
      icon: "examinations" as const,
      group: "academics" as const,
      keywords: [],
    };
    expect(isStudentNavItemActive(examsItem, "/portal/student/quizzes")).toBe(true);
    expect(resolveStudentPageTitle("/portal/student/subjects")).toBe("My Subjects");
    expect(resolveStudentPageTitle("/portal/student/subjects/sub-123")).toBe("My Subjects");
    expect(resolveStudentPageTitle("/portal/student/learning/lessons/les-456")).toBe("Learning Resources");
    expect(resolveStudentPageTitle("/portal/account/requests")).toBe("My Requests");
  });

  it("classifies homework statuses accurately from real deadlines and submission states", () => {
    expect(
      classifyAssignmentStatus(
        { id: "1", title: "Math", dueAt: "2026-12-19T10:00:00Z", submissions: [] },
        "2026-12-20",
      ),
    ).toBe("OVERDUE");
    expect(
      classifyAssignmentStatus(
        { id: "2", title: "Science", dueAt: "2026-12-20T18:00:00Z", submissions: [] },
        "2026-12-20",
      ),
    ).toBe("DUE_TODAY");
    expect(
      classifyAssignmentStatus(
        { id: "3", title: "English", dueAt: "2026-12-25T10:00:00Z", submissions: [] },
        "2026-12-20",
      ),
    ).toBe("UPCOMING");
    expect(
      classifyAssignmentStatus(
        {
          id: "4",
          title: "Hindi",
          dueAt: "2026-12-19T10:00:00Z",
          submissions: [{ id: "s1", status: "SUBMITTED" }],
        },
        "2026-12-20",
      ),
    ).toBe("SUBMITTED");
    expect(
      classifyAssignmentStatus(
        {
          id: "5",
          title: "History",
          dueAt: "2026-12-19T10:00:00Z",
          submissions: [{ id: "s2", status: "GRADED", grade: { obtainedMarks: 9, maxMarksSnapshot: 10, letterGrade: "A" } }],
        },
        "2026-12-20",
      ),
    ).toBe("REVIEWED");
  });
});
