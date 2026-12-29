import { describe, expect, it } from "vitest";
import {
  getTeacherMarksAssignmentScopes,
  selectTeacherCurrentAndNextPeriod,
} from "../../apps/web/src/server/mobile/teacher-dashboard-metrics";

describe("Teacher dashboard metrics", () => {
  it("separates the live class from the next future class and does not revive completed periods", () => {
    const periods = [
      { id: "later", startMinute: 660, endMinute: 705 },
      { id: "finished", startMinute: 480, endMinute: 525 },
      { id: "live", startMinute: 540, endMinute: 585 },
    ];

    expect(selectTeacherCurrentAndNextPeriod(periods, 555)).toEqual({
      currentPeriod: periods[2],
      nextPeriod: periods[0],
    });
    expect(selectTeacherCurrentAndNextPeriod(periods, 800)).toEqual({
      currentPeriod: null,
      nextPeriod: null,
    });
    expect(selectTeacherCurrentAndNextPeriod(periods, 530)).toEqual({
      currentPeriod: null,
      nextPeriod: periods[2],
    });
  });

  it("treats a period start as current and the prior end as no longer current", () => {
    const periods = [
      { id: "first", startMinute: 480, endMinute: 525 },
      { id: "second", startMinute: 540, endMinute: 585 },
    ];

    expect(selectTeacherCurrentAndNextPeriod(periods, 480)).toEqual({
      currentPeriod: periods[0],
      nextPeriod: periods[1],
    });
    expect(selectTeacherCurrentAndNextPeriod(periods, 525)).toEqual({
      currentPeriod: null,
      nextPeriod: periods[1],
    });
  });

  it("scopes pending marks to the assigned subject and section", () => {
    expect(
      getTeacherMarksAssignmentScopes([
        { academicClassId: "class-1", subjectId: "math", sectionId: "section-a" },
        { academicClassId: "class-1", subjectId: "science", sectionId: null },
      ]),
    ).toEqual([
      { academicClassId: "class-1", subjectId: "math", classSectionId: "section-a" },
      { academicClassId: "class-1", subjectId: "science" },
    ]);
  });

  it("handles empty periods and equal boundary timestamps cleanly", () => {
    expect(selectTeacherCurrentAndNextPeriod([], 540)).toEqual({
      currentPeriod: null,
      nextPeriod: null,
    });
    const backToBack = [
      { id: "p2", startMinute: 540, endMinute: 585 },
      { id: "p1", startMinute: 495, endMinute: 540 },
    ];
    expect(selectTeacherCurrentAndNextPeriod(backToBack, 540)).toEqual({
      currentPeriod: backToBack[0],
      nextPeriod: null,
    });
  });
});
