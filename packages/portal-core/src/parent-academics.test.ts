import { describe, it, expect } from "vitest";
import {
  parentExam,
  parentResultScore,
  parentScoreText,
  parentMonthCells,
  addDaysIso,
  parentWorkBadge,
} from "./parent-academics";
import { studentScore } from "./student-results";
import { studentAssignmentList } from "./student-work";
import { learningLink, materialsForCourse, getLessonBlocks } from "./learning-content";

describe("Parent academics", () => {
  it("uses the school's day and keeps overdue corrections separate from submissions", () => {
    const items = ["RETURNED", "DRAFT", "RESUBMITTED", "EVALUATED", "EXCUSED"].map(
      (status, index) => ({
        title: status,
        schoolTimezone: "Asia/Kolkata",
        dueAt: index === 1 ? "2026-03-01T20:00:00Z" : "2026-03-01T10:00:00Z",
        submissions: [{ status }],
      }),
    );
    const list = studentAssignmentList(items, {
      todayIso: "2026-03-02",
      tab: "pending",
      subject: "ALL",
      query: "",
    });
    expect(list.counts).toMatchObject({
      submitted: 2,
      reviewed: 1,
      pending: 2,
      returned: 1,
      overdue: 1,
      due_today: 1,
      excused: 1,
    });
    expect(parentWorkBadge(list.visible[0]!.state, list.visible[0]!.urgency).label).toBe(
      "Returned · Overdue",
    );
  });
  it("picks the active or upcoming exam, then latest past, while respecting selection", () => {
    const exams = ["03", "01", "02"].map((id) => ({
      id,
      startDate: "2026-01-" + id,
      endDate: "2026-01-" + id,
    }));
    expect(parentExam(exams, null, "2026-01-02")?.id).toBe("02");
    expect(parentExam(exams, "01", "2026-01-02")?.id).toBe("01");
    expect(parentExam(exams, "old", "2026-02-01")?.id).toBe("03");
    expect(parentExam([], null, "2026-02-01")).toBeNull();
  });
  it("keeps a genuine zero and never reports an absent or missing score as zero", () => {
    const result = { obtainedMarksTotal: 0, maxMarksTotal: 100, percentage: 0, overallGrade: null };
    expect(parentScoreText(parentResultScore({ ...result, status: "FAIL" }))).toContain("0%");
    expect(parentScoreText(parentResultScore({ ...result, status: "ABSENT" }))).toBe("Absent");
    expect(
      studentScore({
        id: "a",
        grade: null,
        obtainedMarks: 0,
        maxMarks: 100,
        isMissingAssessment: true,
      }).progress,
    ).toBeNull();
  });
  it("handles leap days and multi-day entries across month boundaries", () => {
    const cells = parentMonthCells("2024-02", [{ startDate: "2024-02-28", endDate: "2024-03-02" }]);
    expect(cells[4]?.day).toBe(1);
    expect(cells.at(-1)?.iso).toBe("2024-02-29");
    expect(cells.filter((cell) => cell.items.length)).toHaveLength(2);
    expect(addDaysIso("2024-02-29", 7)).toBe("2024-03-07");
    expect(addDaysIso("2026-01-02", -7)).toBe("2025-12-26");
  });
  it("matches course, classroom and subject and validates lesson content", () => {
    const scope = { branchId: "one", classroomId: "A", id: "id", title: "Test", description: null };
    const course = { ...scope, subject: { id: "math", name: "Math", code: "M" } };
    const file = {
      ...scope,
      subjectId: "math",
      fileAsset: null,
      externalUrl: null,
      materialKind: "PDF",
    };
    expect(
      materialsForCourse(course, [
        file,
        { ...file, branchId: "two" },
        { ...file, classroomId: "B" },
        { ...file, subjectId: "bio" },
      ]),
    ).toEqual([file]);
    expect(learningLink("javascript:alert(1)")).toBeNull();
    expect(learningLink("https://example.org/read")).toBe("https://example.org/read");
    const ok = { id: "ok", type: "text", content: "notes" };
    expect(
      getLessonBlocks({
        ...scope,
        summary: null,
        revisions: [{ blocksJson: [null, ok, { ...ok, content: 5 }] }],
      }),
    ).toEqual([ok]);
  });
});
