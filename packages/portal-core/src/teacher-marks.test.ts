import { expect, it } from "vitest";
import { assessTeacherMark, teacherMarksLocked } from "./teacher-marks";

it("keeps missing marks distinct from a zero score", () => {
  expect(assessTeacherMark("PRESENT", " ", 20)).toEqual({
    complete: false,
    invalid: false,
    value: null,
  });
  expect(assessTeacherMark("PRESENT", "0", 20)).toEqual({
    complete: true,
    invalid: false,
    value: 0,
  });
  expect(assessTeacherMark("PRESENT", "19.25", 20).value).toBe(19.25);
  expect(assessTeacherMark("NOT_MARKED", "10", 20).complete).toBe(false);
});
it.each(["ABSENT", "EXEMPTED", "DEFERRED"] as const)("drops stale scores for %s", (status) => {
  expect(assessTeacherMark(status, "15", 20)).toEqual({
    complete: true,
    invalid: false,
    value: null,
  });
});
it.each(["20.01", "-1", "2.345", "1e1", "NaN"])("rejects invalid score %s", (score) => {
  expect(assessTeacherMark("PRESENT", score, 20).invalid).toBe(true);
});
it("keeps reviewed submissions read-only", () => {
  for (const status of ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "LOCKED"])
    expect(teacherMarksLocked(status)).toBe(true);
  expect(teacherMarksLocked("DRAFT")).toBe(false);
});
