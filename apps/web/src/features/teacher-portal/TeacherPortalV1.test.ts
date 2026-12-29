import { describe, expect, it } from "vitest";
import {
  ALL_TEACHER_NAV_GROUPS,
  DEFAULT_TEACHER_ACCESS,
  TEACHER_HINDI_LABELS,
  getTeacherGreetingKey,
  isTeacherNavItemActive,
  isTeacherOnlyActor,
  resolveTeacherNavigationGroups,
  resolveTeacherPageTitle,
  type TeacherShellContext,
} from "./teacher-portal-config";
import { buildTeacherClassDetailHref, selectAuthorizedTeacherClass } from "@arclivo/portal-core";
import { mapTeacherTaskRouteToWeb } from "./TeacherClientApi";
import { isLibrarianOnlyActor } from "../librarian-portal/librarian-portal-config";
import { isParentOnlyActor } from "../parent-portal/parent-portal-config";
import { isStudentOnlyActor } from "../student-portal/student-portal-config";

describe("Teacher Portal V1 configuration & isolation", () => {
  it("captures teacher-only actors accurately", () => {
    expect(isTeacherOnlyActor(["TEACHER"])).toBe(true);
    expect(isTeacherOnlyActor(["CLASS_TEACHER"])).toBe(true);
    expect(isTeacherOnlyActor(["SUBJECT_TEACHER"])).toBe(true);
    expect(isTeacherOnlyActor(["TEACHER", "CLASS_TEACHER", "SUBJECT_TEACHER"])).toBe(true);
    expect(isTeacherOnlyActor(["teacher"])).toBe(true);
  });

  it("excludes multi-role, admin, principal, and non-teacher accounts", () => {
    expect(isTeacherOnlyActor(["TEACHER", "SCHOOL_ADMIN"])).toBe(false);
    expect(isTeacherOnlyActor(["TEACHER", "PRINCIPAL"])).toBe(false);
    expect(isTeacherOnlyActor(["TEACHER", "LIBRARIAN"])).toBe(false);
    expect(isTeacherOnlyActor(["TEACHER", "ACCOUNTANT"])).toBe(false);
    expect(isTeacherOnlyActor(["TEACHER", "HR_MANAGER"])).toBe(false);
    expect(isTeacherOnlyActor(["CLASS_TEACHER", "VICE_PRINCIPAL"])).toBe(false);
    expect(isTeacherOnlyActor(["SCHOOL_ADMIN"])).toBe(false);
    expect(isTeacherOnlyActor(["STUDENT"])).toBe(false);
    expect(isTeacherOnlyActor(["PARENT"])).toBe(false);
    expect(isTeacherOnlyActor([])).toBe(false);
  });

  it("does not regress Student, Parent, or Librarian portal actor detection", () => {
    expect(isStudentOnlyActor(["STUDENT"], "STUDENT")).toBe(true);
    expect(isParentOnlyActor(["PARENT"], "GUARDIAN")).toBe(true);
    expect(isLibrarianOnlyActor(["LIBRARIAN"])).toBe(true);
    expect(isLibrarianOnlyActor(["TEACHER"])).toBe(false);
  });

  it("excludes administrative and business-services items from teacher navigation", () => {
    const allItems = ALL_TEACHER_NAV_GROUPS.flatMap((g) => g.items);
    const allGroupLabels = ALL_TEACHER_NAV_GROUPS.map((g) => g.label.toLowerCase());
    const allItemLabels = allItems.map((i) => i.label.toLowerCase());
    const allHrefs = allItems.map((i) => i.href);

    expect(allGroupLabels).not.toContain("business services");
    expect(allItemLabels.some((l) => l.includes("manage academic session"))).toBe(false);
    expect(allItemLabels.some((l) => l.includes("school configuration"))).toBe(false);
    expect(allItemLabels.some((l) => l.includes("school setup"))).toBe(false);
    expect(allItemLabels.some((l) => l.includes("subscription"))).toBe(false);
    expect(allItemLabels.some((l) => l.includes("billing"))).toBe(false);
    expect(allItemLabels.some((l) => l.includes("domain"))).toBe(false);
    expect(allHrefs).not.toContain("/portal/account/profile");
    expect(allHrefs).toContain("/portal/employee/profile");
    expect(allHrefs).toContain("/portal/teacher");
    expect(allHrefs).toContain("/portal/teacher/classes");
    expect(allHrefs).toContain("/portal/teacher/attendance");
    expect(allHrefs).toContain("/portal/teacher/marks");
  });

  it("has Hindi labels for every navigation group and item", () => {
    for (const group of ALL_TEACHER_NAV_GROUPS) {
      expect(TEACHER_HINDI_LABELS[group.label], `missing group label ${group.label}`).toBeTruthy();
      for (const item of group.items) {
        expect(TEACHER_HINDI_LABELS[item.label], `missing item label ${item.label}`).toBeTruthy();
      }
    }
    expect(TEACHER_HINDI_LABELS["Current Class"]).toBe("वर्तमान कक्षा");
    expect(TEACHER_HINDI_LABELS.Now).toBe("अभी");
  });

  it("matches active routes and page titles accurately", () => {
    const dashboard = ALL_TEACHER_NAV_GROUPS[0]!.items[0]!;
    const homework = ALL_TEACHER_NAV_GROUPS[1]!.items[0]!;
    const settings = ALL_TEACHER_NAV_GROUPS[5]!.items[1]!;

    expect(isTeacherNavItemActive(dashboard, "/portal/teacher")).toBe(true);
    expect(isTeacherNavItemActive(dashboard, "/portal/teacher/classes")).toBe(false);
    expect(isTeacherNavItemActive(homework, "/portal/lms/submissions")).toBe(true);
    expect(isTeacherNavItemActive(homework, "/portal/teacher/homework")).toBe(true);
    expect(isTeacherNavItemActive(settings, "/portal/account/security")).toBe(true);

    expect(resolveTeacherPageTitle("/portal/teacher")).toBe("Teacher Dashboard");
    expect(resolveTeacherPageTitle("/portal/teacher/classes/abc")).toBe("Class Details");
    expect(resolveTeacherPageTitle("/portal/teacher/students/xyz")).toBe("Student Profile");
    expect(resolveTeacherPageTitle("/portal/employee/profile")).toBe("My Profile");
    expect(resolveTeacherPageTitle("/portal/support")).toBe("Help & Support");
  });

  it("maps mobile task routes and greeting keys cleanly", () => {
    expect(mapTeacherTaskRouteToWeb("/(teacher)/attendance")).toBe("/portal/teacher/attendance");
    expect(mapTeacherTaskRouteToWeb("/(teacher)/submission-review")).toBe(
      "/portal/teacher/homework?tab=submissions",
    );
    expect(mapTeacherTaskRouteToWeb("/(teacher)/submission-review?assignmentId=asg-42")).toBe(
      "/portal/teacher/homework?tab=submissions&assignmentId=asg-42",
    );
    expect(mapTeacherTaskRouteToWeb("/(teacher)/marks")).toBe("/portal/teacher/marks");
    expect(mapTeacherTaskRouteToWeb("/(teacher)/meetings")).toBe("/portal/teacher/meetings");

    expect(getTeacherGreetingKey(8)).toBe("Good morning");
    expect(getTeacherGreetingKey(14)).toBe("Good afternoon");
    expect(getTeacherGreetingKey(19)).toBe("Good evening");
  });

  it("hides Class Teacher Workspace and Parent Meetings when unauthorized", () => {
    const baseCtx: TeacherShellContext = {
      schoolId: "sch-1",
      userId: "u-1",
      employeeId: "emp-1",
      teacherName: "Kavita Rao",
      employeeCode: "T01",
      designation: "Teacher",
      branchId: "br-1",
      branchName: "Main",
      academicSessionId: "as-1",
      academicSessionName: "2026-2027",
      isArchivedSession: false,
      isClassTeacher: false,
      classTeacherSummary: null,
      hasTeachingAssignment: true,
      access: {
        ...DEFAULT_TEACHER_ACCESS,
        meetings: false,
        marks: false,
        lessons: false,
      },
    };

    const subjectKeys = resolveTeacherNavigationGroups(baseCtx)
      .flatMap((g) => g.items)
      .map((i) => i.key);
    expect(subjectKeys).not.toContain("classTeacher");
    expect(subjectKeys).not.toContain("meetings");
    expect(subjectKeys).not.toContain("marks");
    expect(subjectKeys).not.toContain("lessonPlans");
    expect(subjectKeys).toContain("dashboard");
    expect(subjectKeys).toContain("attendance");

    const ctCtx: TeacherShellContext = {
      ...baseCtx,
      isClassTeacher: true,
      classTeacherSummary: "Grade 8 A",
      access: { ...DEFAULT_TEACHER_ACCESS, meetings: true },
    };
    const classTeacherKeys = resolveTeacherNavigationGroups(ctCtx)
      .flatMap((g) => g.items)
      .map((i) => i.key);
    expect(classTeacherKeys).toContain("classTeacher");
    expect(classTeacherKeys).toContain("meetings");
    expect(TEACHER_HINDI_LABELS["No teaching assignment"]).toBeTruthy();
    expect(TEACHER_HINDI_LABELS["Timetable temporarily unavailable"]).toBeTruthy();
  });

  it("preserves exact sectionId in Phase 2 class navigation without classes[0] fallback", () => {
    expect(buildTeacherClassDetailHref("cls-8", "sec-b")).toBe(
      "/portal/teacher/classes/cls-8?sectionId=sec-b",
    );
    const items = [
      { academicClassId: "cls-8", sectionId: "sec-a", name: "8A" },
      { academicClassId: "cls-8", sectionId: "sec-b", name: "8B" },
    ];
    expect(selectAuthorizedTeacherClass(items, "cls-8", "sec-b").match?.name).toBe("8B");
    expect(selectAuthorizedTeacherClass(items, "cls-8").match).toBeNull();
    expect(selectAuthorizedTeacherClass(items, "cls-8").ambiguousSections).toHaveLength(2);
    expect(resolveTeacherPageTitle("/portal/calendar")).toBe("Calendar");
  });
});
