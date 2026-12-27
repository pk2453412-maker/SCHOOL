import { describe, expect, it } from "vitest";
import {
  availablePortalWorkspaces,
  classifyAssignmentStatus,
  studentDueLabel,
  studentAssignmentList,
  studentDeadlineClosed,
  studentResponseError,
  isActiveOrUpcomingExam,
  isTeachingPeriod,
  pendingStudentWork,
  studentAcademicAccess,
  studentSchoolDate,
  studentSubmissionAction,
  formatPortalCurrency,
  formatPortalDate,
  mobileTabNavigation,
  resolveAvailableMobileWorkspaces,
  resolvePortalCapabilities,
  translatePortalText,
} from "./index";

describe("shared student portal rules", () => {
  it("counts deadlines without losing draft, correction or grading state", () => {
    const items = ["DRAFT", "RETURNED", "GRADED", "EXCUSED", "SUBMITTED", "NOT_STARTED"].map(
      (status, i) => ({
        title: status,
        dueAt: i === 0 ? "2026-08-11T19:30:00Z" : "2026-08-11T12:00:00Z",
        schoolTimezone: "Asia/Kolkata",
        subject: { id: "math", name: "Mathematics" },
        submissions: [{ status }],
      }),
    );
    const options = { todayIso: "2026-08-12", subject: "math", query: "MATH" };
    const result = studentAssignmentList(items, { ...options, tab: "due_today" });
    expect(result.counts).toMatchObject({
      pending: 3,
      submitted: 2,
      reviewed: 1,
      returned: 1,
      draft: 1,
      due_today: 1,
      overdue: 2,
      all: 6,
      excused: 1,
    });
    expect(result.visible.map((row) => row.state)).toEqual(["DRAFT"]);
    expect(
      studentAssignmentList(items, { ...options, tab: "overdue" }).visible.map((row) => row.state),
    ).toContain("RETURNED");
    expect(
      studentAssignmentList(items, { ...options, tab: "pending", subject: "history" }).counts.all,
    ).toBe(0);
  });
  it("enforces the exact grace boundary without blocking late work when allowed", () => {
    const item = {
      dueAt: "2026-08-11T12:00:00Z",
      gracePeriodMinutes: 5,
      allowLateSubmission: false,
    };
    const end = Date.parse(item.dueAt) + 300000;
    expect(studentDeadlineClosed(item, end)).toBe(false);
    expect(studentDeadlineClosed(item, end + 1)).toBe(true);
    expect(studentDeadlineClosed({ ...item, allowLateSubmission: true }, end + 1)).toBe(false);
  });
  it("checks written answers, links and files before final submission", () => {
    const empty = { responseText: "  ", externalRefUrl: "", attachmentCount: 0, draft: false };
    expect(studentResponseError(empty)).toBeTruthy();
    expect(studentResponseError({ ...empty, draft: true })).toBeNull();
    expect(
      studentResponseError({ ...empty, externalRefUrl: "https://school.example/work" }),
    ).toBeNull();
    expect(studentResponseError({ ...empty, externalRefUrl: "file:///homework" })).toBeTruthy();
    expect(studentResponseError({ ...empty, attachmentCount: 10 })).toBeNull();
    expect(studentResponseError({ ...empty, attachmentCount: 11 })).toBeTruthy();
  });
  it("uses the school calendar across midnight and preserves date-only deadlines", () => {
    const item = { dueAt: "2026-08-12T19:00:00Z", schoolTimezone: "Asia/Kolkata" };
    expect(studentDueLabel(item.dueAt, item.schoolTimezone)).toContain("13 Aug 2026");
    expect(studentSchoolDate(item.dueAt, item.schoolTimezone)).toBe("2026-08-13");
    expect(classifyAssignmentStatus(item, "2026-08-13")).toBe("DUE_TODAY");
    expect(studentSchoolDate("2026-08-12", "America/New_York")).toBe("2026-08-12");
    expect(studentSchoolDate("invalid")).toBe("");
  });

  it("counts only actionable work, with returned and draft statuses preserved", () => {
    const items = [
      "SUBMITTED",
      "DRAFT",
      "RETURNED",
      "SUBMITTED_LATE",
      "UNDER_REVIEW",
      "RESUBMITTED",
      "EXCUSED",
      "GRADED",
      "NOT_STARTED",
      "REVIEWED",
      "LATE_SUBMITTED",
    ].map((status) => ({ dueAt: "2026-08-10", submissions: [{ status }] }));
    expect(pendingStudentWork(items, "2026-08-12").map((row) => row.state)).toEqual([
      "OVERDUE",
      "RETURNED",
      "DRAFT",
    ]);
  });

  it("distinguishes corrections from first submissions and locks offline or excused work", () => {
    for (const status of ["RETURNED", "RETURNED_FOR_CORRECTION", "RESUBMISSION_REQUIRED"]) {
      const state = classifyAssignmentStatus({ submissions: [{ status }] }, "2026-08-12");
      expect(studentSubmissionAction(state, "TEXT", false)).toBe("RESUBMIT");
    }
    for (const mode of ["NONE", "OFFLINE_ONLY", "OFFLINE_APPROVED"]) {
      expect(studentSubmissionAction("DRAFT", mode, true)).toBeNull();
    }
    expect(studentSubmissionAction("DRAFT", "TEXT", false)).toBe("SUBMIT");
    expect(studentSubmissionAction("REVIEWED", "TEXT", false)).toBeNull();
    expect(studentSubmissionAction("EXCUSED", "TEXT", true)).toBeNull();
  });

  it("excludes breaks and cancelled classes, and counts exams beyond the five-item preview", () => {
    expect(
      [
        { isBreak: true },
        { isBreak: false, activeOverride: { overrideType: "CANCELLED" } },
        { isBreak: false },
      ].filter(isTeachingPeriod),
    ).toHaveLength(1);
    const exams = ["ACTIVE", ...Array(6).fill("UPCOMING"), "COMPLETED"].map((bucket) => ({
      bucket,
    }));
    expect(exams.filter(isActiveOrUpcomingExam)).toHaveLength(7);
  });

  it("keeps read, submit, exam and result permissions separate", () => {
    const read = studentAcademicAccess(new Set(["homework.view", "school.exams.view"]));
    expect(read).toEqual({
      canViewHomework: true,
      canSubmitHomework: false,
      canViewExams: true,
      canViewResults: false,
      canViewReportCards: false,
    });
    expect(
      studentAcademicAccess(new Set(["school.lms.view", "school.lms.assignments.submit"]))
        .canSubmitHomework,
    ).toBe(true);
    expect(studentAcademicAccess(new Set(["results.view"])).canViewReportCards).toBe(false);
    expect(studentAcademicAccess(new Set(["report_cards.view"])).canViewReportCards).toBe(true);
    expect(studentAcademicAccess(new Set()).canViewResults).toBe(false);
  });
});

describe("self-service workspace capabilities", () => {
  it("lists only identity-linked workspaces", () => {
    expect(
      availablePortalWorkspaces({ student: false, parent: true, teacher: true, employee: false }),
    ).toEqual(["PARENT", "TEACHER"]);
  });

  it("rejects a workspace without a verified identity link", () => {
    expect(() =>
      resolvePortalCapabilities(
        { userId: "u", schoolId: "s", membershipId: "m", workspace: "PARENT" },
        { student: true, parent: false, teacher: false, employee: false },
      ),
    ).toThrow(/not linked/);
  });

  it("does not grant finance capabilities in a student workspace", () => {
    const context = resolvePortalCapabilities(
      { userId: "u", schoolId: "s", membershipId: "m", workspace: "STUDENT" },
      { student: true, parent: false, teacher: false, employee: false },
    );
    expect(context.capabilities).not.toContain("fees.linked");
    expect(context.capabilities).toContain("results.published.self");
  });

  it("defines 5 primary tabs per mobile workspace including ADMIN", () => {
    for (const kind of ["STUDENT", "PARENT", "TEACHER", "EMPLOYEE", "ADMIN"] as const) {
      expect(mobileTabNavigation[kind]).toHaveLength(5);
    }
    expect(resolveAvailableMobileWorkspaces(["TEACHER", "EMPLOYEE"], true)).toEqual([
      "TEACHER",
      "EMPLOYEE",
      "ADMIN",
    ]);
  });

  it("formats localization, currency, and dates for English and Hindi", () => {
    expect(translatePortalText("hi", "Homework")).toBe("गृहकार्य");
    expect(translatePortalText("en", "Homework")).toBe("Homework");
    expect(formatPortalCurrency(1250, "INR", "en")).toContain("1,250");
    expect(formatPortalDate("2026-12-13", "en")).toContain("2026");
  });
});
