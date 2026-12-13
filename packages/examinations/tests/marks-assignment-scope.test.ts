import { describe, expect, it } from "vitest";
import {
  isStudentWithinMarksAssignmentScope,
  validateMarksEntryMutation,
} from "../src/marks/index";

const baseInput = {
  enrollment: {
    branchId: "branch-1",
    academicSessionId: "session-1",
    className: "Grade 8",
    sectionName: "Blue",
  },
  branchId: "branch-1",
  academicSessionId: "session-1",
  className: "Grade 8",
  assignmentScopes: [{ sectionNames: ["Blue", "B"], teachingGroupId: null }],
  teachingGroupIds: new Set<string>(),
};

describe("teacher marks assignment scope", () => {
  it("allows only students matching the active branch, session, class, and assigned section", () => {
    expect(isStudentWithinMarksAssignmentScope(baseInput)).toBe(true);
    expect(
      isStudentWithinMarksAssignmentScope({
        ...baseInput,
        enrollment: { ...baseInput.enrollment, sectionName: "Green" },
      }),
    ).toBe(false);
    expect(
      isStudentWithinMarksAssignmentScope({
        ...baseInput,
        enrollment: { ...baseInput.enrollment, branchId: "branch-2" },
      }),
    ).toBe(false);
    expect(
      isStudentWithinMarksAssignmentScope({
        ...baseInput,
        enrollment: { ...baseInput.enrollment, academicSessionId: "session-2" },
      }),
    ).toBe(false);
    expect(
      isStudentWithinMarksAssignmentScope({
        ...baseInput,
        enrollment: { ...baseInput.enrollment, className: "Grade 9" },
      }),
    ).toBe(false);
  });

  it("requires membership in an assigned teaching group for group-scoped marks", () => {
    const groupScope = {
      ...baseInput,
      assignmentScopes: [{ sectionNames: [], teachingGroupId: "group-1" }],
    };

    expect(isStudentWithinMarksAssignmentScope(groupScope)).toBe(false);
    expect(
      isStudentWithinMarksAssignmentScope({
        ...groupScope,
        teachingGroupIds: new Set(["group-1"]),
      }),
    ).toBe(true);
  });

  it("allows class-wide assignments without imposing a section restriction", () => {
    expect(
      isStudentWithinMarksAssignmentScope({
        ...baseInput,
        enrollment: { ...baseInput.enrollment, sectionName: "Green" },
        assignmentScopes: [{ sectionNames: [], teachingGroupId: null }],
      }),
    ).toBe(true);
  });

  it("prevents edits after marks have been submitted or entered review", () => {
    for (const submissionStatus of ["SUBMITTED", "UNDER_REVIEW"] as const) {
      expect(() =>
        validateMarksEntryMutation({
          obtainedMarks: 80,
          maxMarks: 100,
          allowNegative: false,
          attendanceStatus: "PRESENT",
          isEntryLocked: false,
          submissionStatus,
        }),
      ).toThrow(/cannot be directly edited/);
    }
  });
});
