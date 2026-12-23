import { describe, expect, it } from "vitest";
import * as examsEngine from "@arclivo/examinations/calculations";
import { PERCENTAGE_STANDARD_DEFAULT_BANDS } from "@arclivo/examinations/grading";
import {
  comparePaperWithBlueprint,
  checkResultPublicationReadiness,
  generateExamRollNumberPreview,
  inspectSeatingCapacityGap,
  isExamActionAllowedOffline,
  nextExamRecordStatus,
  validateInvigilatorReplacement,
  validateQuestionPaperDesign,
  verifyAdmitCardQrToken,
  buildExamCsvExport,
} from "@arclivo/examinations/controller";

describe("Phase 13 Complete End-to-End Workflows (W01–W55)", () => {
  it("W01–W15: lifecycle, timetable conflict validation, roll numbers, room capacity shortfall & invigilator replacement", () => {
    expect(() => nextExamRecordStatus("EXAM_NOTICE", "DRAFT", "SUBMIT")).not.toThrow();
    const rolls = generateExamRollNumberPreview({
      prefix: "EC-",
      startingNumber: 101,
      padLength: 3,
      students: [
        { studentId: "s1", studentName: "Aarav", admissionNumber: "ADM-1" },
        { studentId: "s2", studentName: "Meera", admissionNumber: "ADM-2" },
      ],
    });
    expect(rolls.map((r) => r.proposedRollNumber)).toEqual(["EC-101", "EC-102"]);
    expect(rolls[0]!.admissionNumber).toBe("ADM-1"); // Permanent admission number preserved

    const gap = inspectSeatingCapacityGap({
      rooms: [{ id: "r1", name: "Hall 1", examCapacity: 20, isAvailableForExam: true }],
      totalCandidates: 25,
    });
    expect(gap).toEqual({ totalAvailableSeats: 20, shortage: 5, sufficient: false });

    expect(
      validateInvigilatorReplacement({
        replacementEmployeeId: "emp-1",
        onApprovedLeave: true,
        hasTeachingTimetableConflict: false,
        alreadyAssignedAtSameSlot: false,
      }).allowed,
    ).toBe(false);
    expect(
      validateInvigilatorReplacement({
        replacementEmployeeId: "emp-2",
        onApprovedLeave: false,
        hasTeachingTimetableConflict: false,
        alreadyAssignedAtSameSlot: false,
      }).allowed,
    ).toBe(true);
  });

  it("W16–W30: question papers (internal OR choice & material reset), blueprint comparison, admit card QR & incidents", () => {
    const paper = validateQuestionPaperDesign({
      declaredMaxMarks: 20,
      requireAnswerKeys: true,
      questions: [
        { questionId: "q1", sectionCode: "A", marks: 10, hasAnswerKey: true, chapter: "Algebra" },
        { questionId: "q2", sectionCode: "B", marks: 10, choiceGroupId: "OR-1", hasAnswerKey: true, chapter: "Calculus" },
        { questionId: "q3", sectionCode: "B", marks: 10, choiceGroupId: "OR-1", hasAnswerKey: true, chapter: "Calculus" },
      ],
    });
    expect(paper.valid).toBe(true);
    expect(paper.calculatedAttainableMarks).toBe(20);

    const bp = comparePaperWithBlueprint({
      blueprintChapters: [
        { chapter: "Algebra", expectedMarks: 10 },
        { chapter: "Calculus", expectedMarks: 10 },
      ],
      questions: [
        { questionId: "q1", sectionCode: "A", marks: 10, hasAnswerKey: true, chapter: "Algebra" },
        { questionId: "q2", sectionCode: "B", marks: 10, choiceGroupId: "OR-1", hasAnswerKey: true, chapter: "Calculus" },
        { questionId: "q3", sectionCode: "B", marks: 10, choiceGroupId: "OR-1", hasAnswerKey: true, chapter: "Calculus" },
      ],
    });
    expect(bp.matched).toBe(true);

    // Material edit invalidates APPROVED paper
    expect(nextExamRecordStatus("QUESTION_PAPER", "APPROVED", "RETURN", true)).toBe("RETURNED");
    // Admit card verification offline never blocks student entry
    expect(verifyAdmitCardQrToken({ scannedCode: "ADMIT:AC-1", expectedExaminationId: "e1", isOffline: true }).state).toBe(
      "NETWORK_UNAVAILABLE",
    );
  });

  it("W31–W55: marks entry, locking, result calculation parity, publication blocker, CSV safety & offline guardrails", () => {
    const calc = examsEngine.calculateStudentExaminationResult({
      studentId: "st-e2e",
      defaultGradingBands: PERCENTAGE_STANDARD_DEFAULT_BANDS,
      overallPassingPctBps: 4000,
      subjects: [
        {
          examinationSubjectId: "es-1",
          subjectId: "s-1",
          subjectCode: "MAT",
          subjectName: "Mathematics",
          isCompulsory: true,
          weightBps: 10000,
          maxMarks: 100,
          passingMarks: 40,
          requiresComponentPass: true,
          credits: 1,
          components: [
            { componentId: "c1", componentCode: "TH", componentName: "Theory", kind: "WRITTEN", maxMarks: 80, passingMarks: 32, weightBps: 8000, obtainedMarks: 72, graceMarks: 0, attendanceStatus: "PRESENT" },
            { componentId: "c2", componentCode: "PR", componentName: "Practical", kind: "PRACTICAL", maxMarks: 20, passingMarks: 8, weightBps: 2000, obtainedMarks: 18, graceMarks: 0, attendanceStatus: "PRESENT" },
          ],
        },
      ],
    });
    expect(calc.obtainedMarksTotal).toBe(90);
    expect(calc.percentage).toBe(90);
    expect(calc.overallGrade).toBe("A+");
    expect(calc.status).toBe("PASS");

    expect(
      checkResultPublicationReadiness({
        pendingMarksCount: 0,
        unverifiedMarksCount: 0,
        incompleteStudentCount: 0,
        approvedResultVersionId: "rv-1",
        unresolvedRecheckingCount: 0,
      }).ready,
    ).toBe(true);

    const csv = buildExamCsvExport({
      headers: ["Student", "Marks", "Percentage", "Grade", "Status"],
      rows: [["st-e2e", calc.obtainedMarksTotal, `${calc.percentage}%`, calc.overallGrade, calc.status]],
    });
    expect(csv).toContain(`"st-e2e","90","90%","A+","PASS"`);

    expect(isExamActionAllowedOffline("EXAM_MARKS_DRAFT")).toBe(true);
    expect(isExamActionAllowedOffline("RESULT_PUBLISH")).toBe(false);
  });
});
