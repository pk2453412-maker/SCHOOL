import { describe, expect, it } from "vitest";
import {
  loadTeacherRoster,
  CANONICAL_ASSIGNMENT_TYPES,
  CANONICAL_SUBMISSION_MODES,
  PENDING_TEACHER_REVIEW_STATUSES,
  teacherDashboardAccess,
  formatZonedDateTimeLabel,
  getSubmissionModeLabel,
  resolveRequestedClassroomSelection,
  utcIsoToZonedDateAndTime,
  validateTeacherEvaluationMarks,
  zonedDateTimeToUtcIso,
} from "./index";

describe("Phase 4 Teacher LMS shared domain contracts", () => {
  it("exposes exact canonical submission modes matching backend schema (P0-01)", () => {
    const values = CANONICAL_SUBMISSION_MODES.map((m) => m.value);
    expect(values).toEqual([
      "TEXT",
      "PHOTO",
      "PDF",
      "DOCUMENT",
      "MULTI_ATTACHMENT",
      "OFFLINE_APPROVED",
      "NONE",
    ]);
    expect(values).not.toContain("FILE_UPLOAD");
    expect(values).not.toContain("MIXED");
    expect(values).not.toContain("OFFLINE_NOTEBOOK");
    expect(getSubmissionModeLabel("OFFLINE_APPROVED")).toContain("Offline");
  });

  it("exposes canonical assignment types and pending review statuses (P0-10)", () => {
    expect(CANONICAL_ASSIGNMENT_TYPES.map((t) => t.value)).toEqual([
      "HOMEWORK",
      "CLASSWORK",
      "WORKSHEET",
      "PROJECT",
      "PRACTICAL",
      "ESSAY",
      "RESEARCH",
    ]);
    expect(PENDING_TEACHER_REVIEW_STATUSES).toEqual([
      "SUBMITTED",
      "SUBMITTED_LATE",
      "RESUBMITTED",
    ]);
  });

  it("converts school-local deadlines accurately across Asia/Kolkata, DST, and year boundaries (P0-03)", () => {
    // 28 Dec 2026 23:59 IST (+05:30) == 28 Dec 2026 18:29:00 UTC
    const istIso = zonedDateTimeToUtcIso("2026-12-28", "23:59", "Asia/Kolkata");
    expect(istIso).toBe("2026-12-28T18:29:00.000Z");
    expect(utcIsoToZonedDateAndTime(istIso, "Asia/Kolkata")).toEqual({
      dateIso: "2026-12-28",
      timeHhmm: "23:59",
    });

    // Year crossover: 2026-12-31 23:59 IST == 2026-12-31T18:29:00.000Z
    const nyeIst = zonedDateTimeToUtcIso("2026-12-31", "23:59", "Asia/Kolkata");
    expect(nyeIst).toBe("2026-12-31T18:29:00.000Z");

    // DST comparison in America/New_York: EST (UTC-5) vs EDT (UTC-4)
    expect(zonedDateTimeToUtcIso("2026-01-15", "09:00", "America/New_York")).toBe(
      "2026-01-15T14:00:00.000Z",
    );
    expect(zonedDateTimeToUtcIso("2026-07-15", "09:00", "America/New_York")).toBe(
      "2026-07-15T13:00:00.000Z",
    );

    expect(formatZonedDateTimeLabel(istIso, "Asia/Kolkata", "en-IN")).toMatch(/28 Dec 2026/i);
    expect(() => zonedDateTimeToUtcIso("bad-date", "23:59", "Asia/Kolkata")).toThrow();
  });

  it("enforces exact assignment maximum marks and ungraded guard (P0-08)", () => {
    expect(validateTeacherEvaluationMarks("18.5", 20)).toEqual({ valid: true, value: 18.5 });
    expect(validateTeacherEvaluationMarks("", 20)).toEqual({ valid: true, value: null });
    expect(validateTeacherEvaluationMarks("-1", 20).valid).toBe(false);
    expect(validateTeacherEvaluationMarks("21", 20).valid).toBe(false);
    expect(validateTeacherEvaluationMarks("12.345", 20).valid).toBe(false);

    // Ungraded (0 maxMarks) must block nonzero marks (and never default to 1000)
    expect(validateTeacherEvaluationMarks("5", 0).valid).toBe(false);
    expect(validateTeacherEvaluationMarks("0", 0)).toEqual({ valid: true, value: null });
    expect(validateTeacherEvaluationMarks("", 0)).toEqual({ valid: true, value: null });
  });

  it("never falls back silently to classrooms[0] on class/section mismatch or multiple choices (P0-04)", () => {
    const classrooms = [
      { id: "c1", academicClassId: "cls-8", classSectionId: "sec-a", subjectId: "sub-math" },
      { id: "c2", academicClassId: "cls-8", classSectionId: "sec-b", subjectId: "sub-math" },
    ];

    // Mismatched route param returns explicit error and empty selectedId
    expect(
      resolveRequestedClassroomSelection({
        classrooms,
        requestedClassId: "cls-9",
        requestedSectionId: "sec-x",
      }),
    ).toEqual({
      selectedId: "",
      error: "No authorized classroom matches the requested class and section.",
    });

    // Exact unique section match auto-selects c2
    expect(
      resolveRequestedClassroomSelection({
        classrooms,
        requestedClassId: "cls-8",
        requestedSectionId: "sec-b",
        requestedSubjectId: "sub-math",
      }),
    ).toEqual({ selectedId: "c2", error: null });

    // Unfiltered multi-classroom list waits for explicit teacher pick (no classrooms[0] auto-pick)
    expect(
      resolveRequestedClassroomSelection({
        classrooms,
      }),
    ).toEqual({ selectedId: "", error: null });
  });

  it("decouples quizzes, materials, and syllabus capability flags from unrelated homework grant (P0-09)", () => {
    // Teacher has only quiz publish/manage grants + lms module, NO homework.manage
    const quizOnlyAccess = teacherDashboardAccess(
      ["school.lms.quizzes.publish", "school.lms.questions.manage"],
      ["lms"],
    );
    expect(quizOnlyAccess.homework).toBe(false);
    expect(quizOnlyAccess.quizzes).toBe(true);
    expect(quizOnlyAccess.materials).toBe(false);
    expect(quizOnlyAccess.syllabus).toBe(false);

    // Teacher has homework only, NO quiz permissions
    const hwOnlyAccess = teacherDashboardAccess(["school.lms.homework.create"], ["lms", "homework"]);
    expect(hwOnlyAccess.homework).toBe(true);
    expect(hwOnlyAccess.quizzes).toBe(false);
  });
});

describe("Teacher homework roster", () => {
  it("includes later pages and removes duplicates", async () => {
    const result = await loadTeacherRoster(async (page, size) => {
      expect(size).toBe(100);
      return {
        students: [{ id: "shared" }, { id: String(page) }],
        pagination: { page, totalPages: 3, hasMore: page < 3 },
      };
    });
    expect(result.map(s => s.id)).toEqual(["shared", "1", "2", "3"]);
  });

  it("rejects an incomplete roster instead of showing the first page as complete", async () => {
    await expect(loadTeacherRoster(async page => ({
      students: page === 1 ? [{ id: "a" }] : [],
      pagination: { page, totalPages: 3, hasMore: true },
    }))).rejects.toThrow("Incomplete class roster");
  });
});
