import { describe, expect, it } from "vitest";
import {
  selectedStudentResult,
  studentReportFor,
  studentScore,
  type StudentResultItem,
  type StudentReportCard,
} from "./student-results";

const result: StudentResultItem = {
  id: "r",
  examinationId: "e",
  percentage: "84.50",
  maxMarksTotal: 200,
  obtainedMarksTotal: 169,
  overallGrade: "A",
  status: "PASS",
  rankInClass: 2,
  academicClass: { id: "c", name: "8" },
  examination: { id: "e", code: "T1", name: "Term 1", status: "PUBLISHED" },
  subjectResults: [],
};
const card: StudentReportCard = {
  id: "rc",
  studentResultId: "r",
  resultVersion: { isPublished: true },
  issuedAt: "2026-01-11",
  examination: { ...result.examination, startDate: "2026-01-01" },
  pdfUrl: "/api/card.pdf",
};
const zero = { id: "s", obtainedMarks: 0, maxMarks: 100, grade: "F", status: "FAIL" };

describe("Student results", () => {
  it("distinguishes a zero score from missing work and an absent student", () => {
    expect(studentScore(zero)).toMatchObject({ progress: 0, percentText: "0%", marks: "0 / 100" });
    expect(studentScore({ ...zero, isMissingAssessment: true })).toMatchObject({
      label: "Pending Marks",
      marks: null,
      progress: null,
      grade: null,
    });
    expect(studentScore({ ...zero, isMissingAssessment: true, status: "ABSENT" })).toMatchObject({
      label: "Absent",
      marks: null,
    });
  });
  it.each(["EXEMPTED", "INCOMPLETE", "NOT_APPLICABLE", "WITHHELD"])(
    "omits a numeric score for %s",
    (status) => {
      expect(studentScore({ ...result, status })).toMatchObject({
        marks: null,
        grade: null,
        percentage: null,
        progress: null,
        rank: null,
      });
    },
  );
  it("uses the published percentage, rejects invalid numbers and zero denominators", () => {
    expect(studentScore({ ...result, percentage: "83.75" }).percentText).toBe("83.75%");
    expect(studentScore({ ...zero, maxMarks: 0 }).progress).toBeNull();
    expect(studentScore({ ...zero, percentage: "NaN" }).progress).toBeNull();
  });
  it("shows rank only when enabled by the school", () => {
    expect(studentScore(result).rank).toBeNull();
    expect(
      studentScore({ ...result, examination: { ...result.examination, rankingEnabled: true } })
        .rank,
    ).toBe(2);
  });
  it("opens the latest or requested examination and never substitutes another exam", () => {
    const old = { ...result, id: "older", examination: { ...result.examination, id: "old" } };
    expect(selectedStudentResult([result, old])).toBe(result);
    expect(selectedStudentResult([result, old], "old")).toBe(old);
    expect(selectedStudentResult([result], "old")).toBeUndefined();
  });
  it("matches only the released report for the selected examination and student result", () => {
    expect(
      studentReportFor(result, [
        { ...card, studentResultId: "old" },
        { ...card, resultVersion: { isPublished: false } },
        { ...card, examination: { ...card.examination, id: "other" } },
      ]),
    ).toBeUndefined();
    expect(studentReportFor(result, [card])).toBe(card);
  });
});
