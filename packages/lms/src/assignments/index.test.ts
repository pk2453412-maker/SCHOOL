import { describe, expect, it } from "vitest";
import { isStudentInAssignmentAudience, studentAssignmentDeadline } from "./index";

describe("assignment audience authorization", () => {
  it("only extends deadlines for the assigned classroom and selected student", () => {
    const dueAt = new Date("2026-12-01T12:00:00Z");
    const extendedDueAt = new Date("2026-12-03T12:00:00Z");
    const work = {
      dueAt,
      classroomId: "a",
      audiences: [
        { audienceType: "CLASSROOM", targetId: "a", studentIdsJson: [], extendedDueAt: null },
        {
          audienceType: "SELECTED_STUDENTS",
          targetId: "a",
          studentIdsJson: ["sam"],
          extendedDueAt,
        },
        {
          audienceType: "CLASSROOM",
          targetId: "b",
          studentIdsJson: [],
          extendedDueAt: new Date("2026-12-09T12:00:00Z"),
        },
      ],
    };
    expect(studentAssignmentDeadline(work, "sam")).toEqual(extendedDueAt);
    expect(studentAssignmentDeadline(work, "pat")).toEqual(dueAt);
  });
  it("grants a classroom audience only for the matching classroom", () => {
    const audiences = [{ audienceType: "CLASSROOM", targetId: "classroom-a", studentIdsJson: [] }];
    expect(
      isStudentInAssignmentAudience({
        classroomId: "classroom-a",
        studentId: "student-a",
        audiences,
      }),
    ).toBe(true);
    expect(
      isStudentInAssignmentAudience({
        classroomId: "classroom-b",
        studentId: "student-a",
        audiences,
      }),
    ).toBe(false);
  });

  it("limits selected-student audiences to listed students", () => {
    const audiences = [
      { audienceType: "SELECTED_STUDENTS", targetId: "classroom-a", studentIdsJson: ["student-a"] },
    ];
    expect(
      isStudentInAssignmentAudience({
        classroomId: "classroom-a",
        studentId: "student-a",
        audiences,
      }),
    ).toBe(true);
    expect(
      isStudentInAssignmentAudience({
        classroomId: "classroom-a",
        studentId: "student-b",
        audiences,
      }),
    ).toBe(false);
  });

  it("fails closed on missing classroom and unrelated audience shapes", () => {
    const audiences = [{ audienceType: "SCHOOL", targetId: null, studentIdsJson: ["student-a"] }];
    expect(
      isStudentInAssignmentAudience({ classroomId: null, studentId: "student-a", audiences }),
    ).toBe(false);
    expect(
      isStudentInAssignmentAudience({
        classroomId: "classroom-a",
        studentId: "student-a",
        audiences,
      }),
    ).toBe(false);
  });
});
