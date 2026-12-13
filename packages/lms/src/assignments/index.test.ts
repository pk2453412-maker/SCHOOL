import { describe, expect, it } from "vitest";
import { isStudentInAssignmentAudience } from "./index";

describe("assignment audience authorization", () => {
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
