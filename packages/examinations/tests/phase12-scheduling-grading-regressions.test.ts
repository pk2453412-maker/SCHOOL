import { describe, expect, it } from "vitest";
import { calculateStudentExaminationResult } from "../src/calculations/index";
import { calculateComponentWeightedScore } from "../src/controller-phase13";
import { PERCENTAGE_STANDARD_DEFAULT_BANDS } from "../src/grading/index";
import {
  countCandidatesInScheduleScope,
  solveExaminationSchedule,
  validateExamScheduleEntries,
} from "../src/scheduling/index";
import { validateGradingScaleBands } from "../src/grading/index";

describe("Phase 12 examination critical regressions", () => {
  it("does not mark overlapping class examinations as solved when slots start at different times", () => {
    const result = solveExaminationSchedule({
      subjectsToSchedule: [
        {
          examinationSubjectId: "math",
          academicClassId: "class-10",
          subjectId: "math",
          durationMinutes: 120,
          candidateCount: 20,
        },
        {
          examinationSubjectId: "science",
          academicClassId: "class-10",
          subjectId: "science",
          durationMinutes: 120,
          candidateCount: 20,
        },
      ],
      availableDates: ["2027-03-02"],
      dailySlots: [
        { sessionSlot: "A", startMinute: 540, endMinute: 660 },
        { sessionSlot: "B", startMinute: 600, endMinute: 720 },
      ],
      rooms: [
        { roomId: "room-1", roomName: "Hall 1", examCapacity: 30 },
        { roomId: "room-2", roomName: "Hall 2", examCapacity: 30 },
      ],
    });

    expect(result.status).toBe("INFEASIBLE");
    expect(result.scheduled).toHaveLength(1);
    expect(result.unscheduledSubjectIds).toHaveLength(1);
  });

  it("does not double-book a room across overlapping slots for different classes", () => {
    const result = solveExaminationSchedule({
      subjectsToSchedule: [
        {
          examinationSubjectId: "math",
          academicClassId: "class-10",
          subjectId: "math",
          durationMinutes: 120,
          candidateCount: 20,
        },
        {
          examinationSubjectId: "science",
          academicClassId: "class-9",
          subjectId: "science",
          durationMinutes: 120,
          candidateCount: 20,
        },
      ],
      availableDates: ["2027-03-02"],
      dailySlots: [
        { sessionSlot: "A", startMinute: 540, endMinute: 660 },
        { sessionSlot: "B", startMinute: 600, endMinute: 720 },
      ],
      rooms: [{ roomId: "room-1", roomName: "Hall 1", examCapacity: 30 }],
    });

    expect(result.status).toBe("INFEASIBLE");
    expect(result.scheduled).toHaveLength(1);
    expect(result.unscheduledSubjectIds).toHaveLength(1);
  });

  it("does not schedule outside the configured examination window", () => {
    const result = solveExaminationSchedule({
      subjectsToSchedule: [
        {
          examinationSubjectId: "math",
          academicClassId: "class-10",
          subjectId: "math",
          durationMinutes: 60,
          candidateCount: 20,
        },
      ],
      availableDates: ["2027-03-01"],
      dailySlots: [{ sessionSlot: "A", startMinute: 540, endMinute: 660 }],
      rooms: [{ roomId: "room-1", roomName: "Hall 1", examCapacity: 30 }],
      examStartDateIso: "2027-03-02",
      examEndDateIso: "2027-03-05",
    });

    expect(result.status).toBe("INFEASIBLE");
    expect(result.scheduled).toHaveLength(0);
    expect(result.unscheduledSubjectIds).toEqual(["math"]);
  });

  it("detects room and cohort conflicts against an already published timetable", () => {
    const result = validateExamScheduleEntries({
      examStartDateIso: "2027-03-01",
      examEndDateIso: "2027-03-05",
      entries: [
        {
          examinationSubjectId: "new-subject",
          academicClassId: "class-10",
          classSectionId: "section-a",
          subjectId: "math",
          examinationRoomId: "room-1",
          examDateIso: "2027-03-02",
          startMinute: 600,
          endMinute: 720,
        },
      ],
      existingEntries: [
        {
          id: "published-schedule-1",
          examinationSubjectId: "old-subject",
          academicClassId: "class-10",
          classSectionId: "section-a",
          subjectId: "science",
          examinationRoomId: "room-1",
          examDateIso: "2027-03-02",
          startMinute: 540,
          endMinute: 660,
        },
      ],
    });

    expect(result.conflicts.map((conflict) => conflict.code)).toEqual([
      "CLASS_OVERLAP",
      "ROOM_OVERLAP",
    ]);
    expect(
      result.conflicts.every(
        (conflict) => conflict.conflictingScheduleId === "published-schedule-1",
      ),
    ).toBe(true);
  });

  it("uses class and section candidate counts for room capacity checks", () => {
    const candidates = [
      ...Array.from({ length: 20 }, () => ({ className: "Class 10", sectionName: "A" })),
      ...Array.from({ length: 20 }, () => ({ className: "Class 10", sectionName: "B" })),
      ...Array.from({ length: 20 }, () => ({ className: "Class 9", sectionName: "A" })),
    ];

    expect(countCandidatesInScheduleScope(candidates, "Class 10", "A")).toBe(20);
    expect(countCandidatesInScheduleScope(candidates, "Class 10")).toBe(40);
    const validation = validateExamScheduleEntries({
      examStartDateIso: "2027-03-01",
      examEndDateIso: "2027-03-05",
      roomsById: new Map([["room-1", { roomId: "room-1", roomName: "Hall 1", examCapacity: 30 }]]),
      entries: [
        {
          examinationSubjectId: "math",
          academicClassId: "class-10",
          classSectionId: "section-a",
          subjectId: "math",
          examinationRoomId: "room-1",
          examDateIso: "2027-03-02",
          startMinute: 540,
          endMinute: 660,
          candidateCount: countCandidatesInScheduleScope(candidates, "Class 10", "A"),
        },
      ],
    });
    expect(validation.valid).toBe(true);
  });

  it("rejects grading scales that leave scores without a grade", () => {
    expect(() =>
      validateGradingScaleBands([
        {
          gradeLabel: "A",
          minScore: 50,
          maxScore: 100,
          maxExclusive: false,
          gradePoint: 10,
          isPassing: true,
          displayOrder: 1,
        },
        {
          gradeLabel: "F",
          minScore: 10,
          maxScore: 50,
          maxExclusive: true,
          gradePoint: 0,
          isPassing: false,
          displayOrder: 2,
        },
      ]),
    ).toThrow(/cover the full percentage range/);
  });

  it("rejects non-percentage grade bounds", () => {
    expect(() =>
      validateGradingScaleBands([
        {
          gradeLabel: "A",
          minScore: 50,
          maxScore: 120,
          maxExclusive: false,
          gradePoint: 10,
          isPassing: true,
          displayOrder: 1,
        },
        {
          gradeLabel: "F",
          minScore: 0,
          maxScore: 50,
          maxExclusive: true,
          gradePoint: 0,
          isPassing: false,
          displayOrder: 2,
        },
      ]),
    ).toThrow(/between 0 and 100/);
  });

  it("keeps deferred assessments incomplete instead of labeling them exempt", () => {
    const result = calculateStudentExaminationResult({
      studentId: "student-1",
      defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
      overallPassingPctBps: 3300,
      subjects: [
        {
          examinationSubjectId: "exam-subject-1",
          subjectId: "math",
          subjectCode: "MATH",
          subjectName: "Mathematics",
          isCompulsory: true,
          requiresComponentPass: false,
          maxMarks: 100,
          passingMarks: 33,
          weightBps: 10000,
          components: [
            {
              componentId: "written",
              componentCode: "WR",
              componentName: "Written",
              kind: "WRITTEN",
              maxMarks: 100,
              passingMarks: 33,
              weightBps: 10000,
              obtainedMarks: null,
              graceMarks: 0,
              attendanceStatus: "DEFERRED",
            },
          ],
        },
      ],
    });

    expect(result.status).toBe("INCOMPLETE");
    expect(result.subjectResults[0]?.status).toBe("INCOMPLETE");
    expect(result.subjectResults[0]?.isMissingAssessment).toBe(true);

    const weighted = calculateComponentWeightedScore({
      subjectMaxMarks: 100,
      components: [
        {
          code: "WR",
          obtainedMarks: null,
          maxMarks: 100,
          weightBps: 10000,
          attendanceStatus: "DEFERRED",
        },
      ],
    });
    expect(weighted.incomplete).toBe(true);
    expect(weighted.percentage).toBeNull();
  });
});
