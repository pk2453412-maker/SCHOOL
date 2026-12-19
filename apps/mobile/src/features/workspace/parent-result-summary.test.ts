import { describe, expect, it } from "vitest";
import { summarizeParentPublishedResult } from "./parent-result-summary";

describe("parent published result API mapping", () => {
  it("renders the nested examination and academic class returned by the authorized API", () => {
    expect(
      summarizeParentPublishedResult({
        id: "result-1",
        examination: { name: "Term 1" },
        academicClass: { name: "Grade 5" },
        overallGrade: "A",
        percentage: "91.50",
      }),
    ).toEqual({
      id: "result-1",
      title: "Term 1",
      subtitle: "Grade 5",
      outcome: "A",
    });
  });

  it("falls back to the percentage when no overall grade is assigned", () => {
    expect(
      summarizeParentPublishedResult({
        id: "result-2",
        examination: { name: "Final" },
        academicClass: null,
        overallGrade: null,
        percentage: "78.25",
      }).outcome,
    ).toBe("78.25%");
  });
});
