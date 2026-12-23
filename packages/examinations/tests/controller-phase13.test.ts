import { describe, expect, it } from "vitest";
import {
  buildExamCsvExport,
  calculateBestOfNSubjects,
  calculateComponentWeightedScore,
  checkResultPublicationReadiness,
  comparePaperWithBlueprint,
  examControllerLabels,
  examLabel,
  generateExamRollNumberPreview,
  inspectSeatingCapacityGap,
  isExamActionAllowedOffline,
  mapExamStatusBadge,
  nextExamRecordStatus,
  sanitizeExamCsvCell,
  validateInvigilatorReplacement,
  validateQuestionPaperDesign,
  verifyAdmitCardQrToken,
} from "../src/controller-phase13";

describe("@arclivo/examinations Phase 13 Controller Rules", () => {
  it("provides bilingual EN & HI labels and exact semantic status tones", () => {
    expect(examLabel("Examination Controller", "hi")).toBe("परीक्षा नियंत्रक");
    expect(examLabel("Admit Card", "en")).toBe("Admit Card");
    expect(examLabel("Report Card", "hi")).toBe("प्रगति पत्र");
    expect(Object.keys(examControllerLabels).length).toBeGreaterThanOrEqual(25);

    expect(mapExamStatusBadge("VERIFIED", "hi")).toEqual({ tone: "success", label: "सत्यापित" });
    expect(mapExamStatusBadge("SCHEDULED", "en")).toEqual({ tone: "info", label: "Scheduled" });
    expect(mapExamStatusBadge("PENDING", "en")).toEqual({ tone: "warning", label: "Pending" });
    expect(mapExamStatusBadge("OVERDUE", "hi")).toEqual({ tone: "error", label: "विलंबित" });
    expect(mapExamStatusBadge("DRAFT", "en")).toEqual({ tone: "neutral", label: "Draft" });
  });

  it("enforces question paper attainable marks without double-counting internal OR choices", () => {
    const validPaper = validateQuestionPaperDesign({
      declaredMaxMarks: 15,
      requireAnswerKeys: true,
      questions: [
        { questionId: "q1", sectionCode: "A", marks: 5, hasAnswerKey: true, chapter: "Algebra" },
        { questionId: "q2a", sectionCode: "B", marks: 10, choiceGroupId: "OR-1", hasAnswerKey: true, chapter: "Geometry" },
        { questionId: "q2b", sectionCode: "B", marks: 10, choiceGroupId: "OR-1", hasAnswerKey: true, chapter: "Geometry" },
      ],
    });
    expect(validPaper.valid).toBe(true);
    expect(validPaper.calculatedAttainableMarks).toBe(15);

    const mismatched = validateQuestionPaperDesign({
      declaredMaxMarks: 25, // Wrongly assumes both OR questions count!
      requireAnswerKeys: true,
      questions: [
        { questionId: "q1", sectionCode: "A", marks: 5, hasAnswerKey: false },
        { questionId: "q2a", sectionCode: "B", marks: 10, choiceGroupId: "OR-1", hasAnswerKey: true },
        { questionId: "q2b", sectionCode: "B", marks: 8, choiceGroupId: "OR-1", hasAnswerKey: true },
      ],
    });
    expect(mismatched.valid).toBe(false);
    expect(mismatched.errors.length).toBeGreaterThanOrEqual(3);
  });

  it("invalidates approved question paper on material change and compares blueprint coverage", () => {
    expect(nextExamRecordStatus("QUESTION_PAPER", "DRAFT", "SUBMIT")).toBe("SUBMITTED");
    expect(nextExamRecordStatus("QUESTION_PAPER", "SUBMITTED", "START_REVIEW")).toBe("UNDER_REVIEW");
    expect(nextExamRecordStatus("QUESTION_PAPER", "UNDER_REVIEW", "APPROVE")).toBe("APPROVED");
    expect(nextExamRecordStatus("QUESTION_PAPER", "APPROVED", "APPROVE", true)).toBe("RETURNED");
    expect(() => nextExamRecordStatus("QUESTION_PAPER", "DRAFT", "APPROVE")).toThrow();

    const bp = comparePaperWithBlueprint({
      blueprintChapters: [
        { chapter: "Algebra", expectedMarks: 10 },
        { chapter: "Trigonometry", expectedMarks: 10 },
      ],
      questions: [
        { questionId: "q1", sectionCode: "A", marks: 10, hasAnswerKey: true, chapter: "Algebra" },
        { questionId: "q2", sectionCode: "B", marks: 5, hasAnswerKey: true, chapter: "Trigonometry" },
      ],
    });
    expect(bp.matched).toBe(false);
    expect(bp.gaps).toEqual([{ chapter: "Trigonometry", expected: 10, actual: 5, diff: -5 }]);
  });

  it("generates previewable roll numbers with collision detection without touching admission numbers", () => {
    const preview = generateExamRollNumberPreview({
      prefix: "2027-X-",
      startingNumber: 1,
      padLength: 3,
      existingRollNumbers: new Set(["2027-X-002"]),
      students: [
        { studentId: "s1", studentName: "Aarav", admissionNumber: "ADM-101" },
        { studentId: "s2", studentName: "Meera", admissionNumber: "ADM-102" },
      ],
    });
    expect(preview[0]).toMatchObject({ proposedRollNumber: "2027-X-001", admissionNumber: "ADM-101", duplicateConflict: false });
    expect(preview[1]).toMatchObject({ proposedRollNumber: "2027-X-002", admissionNumber: "ADM-102", duplicateConflict: true });
  });

  it("detects seating capacity shortages and validates invigilator replacement conflicts", () => {
    const cap = inspectSeatingCapacityGap({
      rooms: [
        { id: "r1", name: "Hall A", examCapacity: 30, isAvailableForExam: true },
        { id: "r2", name: "Hall B", examCapacity: 25, isAvailableForExam: false },
      ],
      totalCandidates: 42,
    });
    expect(cap).toEqual({ totalAvailableSeats: 30, shortage: 12, sufficient: false });

    expect(
      validateInvigilatorReplacement({
        replacementEmployeeId: "e1",
        onApprovedLeave: true,
        hasTeachingTimetableConflict: false,
        alreadyAssignedAtSameSlot: false,
      }).allowed,
    ).toBe(false);
    expect(
      validateInvigilatorReplacement({
        replacementEmployeeId: "e2",
        onApprovedLeave: false,
        hasTeachingTimetableConflict: true,
        alreadyAssignedAtSameSlot: false,
      }).allowed,
    ).toBe(false);
    expect(
      validateInvigilatorReplacement({
        replacementEmployeeId: "e3",
        onApprovedLeave: false,
        hasTeachingTimetableConflict: false,
        alreadyAssignedAtSameSlot: false,
      }).allowed,
    ).toBe(true);
  });

  it("supports all 8 digital admit card verification states without rejecting offline entry", () => {
    expect(verifyAdmitCardQrToken({ scannedCode: "ADMIT:1", expectedExaminationId: "ex1", isOffline: true }).state).toBe(
      "NETWORK_UNAVAILABLE",
    );
    expect(verifyAdmitCardQrToken({ scannedCode: "ADMIT:1", expectedExaminationId: "ex1", record: null }).state).toBe(
      "REGISTRATION_UNAVAILABLE",
    );
    expect(
      verifyAdmitCardQrToken({
        scannedCode: "ADMIT:1",
        expectedExaminationId: "ex1",
        record: { examinationId: "ex1", cardNumber: "AC-1", revokedAt: "2027-03-01", eligible: true, reissuedCardNumber: "AC-2" },
      }).state,
    ).toBe("REISSUED_DOCUMENT");
    expect(
      verifyAdmitCardQrToken({
        scannedCode: "ADMIT:1",
        expectedExaminationId: "ex1",
        record: { examinationId: "ex1", cardNumber: "AC-1", revokedAt: "2027-03-01", eligible: true },
      }).state,
    ).toBe("CANCELLED_DOCUMENT");
    expect(
      verifyAdmitCardQrToken({
        scannedCode: "ADMIT:1",
        expectedExaminationId: "ex1",
        record: { examinationId: "ex2", cardNumber: "AC-1", revokedAt: null, eligible: true },
      }).state,
    ).toBe("INCORRECT_EXAMINATION");
    expect(
      verifyAdmitCardQrToken({
        scannedCode: "ADMIT:1",
        expectedExaminationId: "ex1",
        record: { examinationId: "ex1", cardNumber: "AC-1", revokedAt: null, eligible: false },
      }).state,
    ).toBe("ADDITIONAL_REVIEW_REQUIRED");
    expect(
      verifyAdmitCardQrToken({
        scannedCode: "ADMIT:1",
        expectedExaminationId: "ex1",
        record: { examinationId: "ex1", cardNumber: "AC-1", revokedAt: null, eligible: true },
      }).state,
    ).toBe("VALID");
  });

  it("handles Best-of-N subjects, weighted component calculation, publication readiness, offline safety & CSV escaping", () => {
    const best = calculateBestOfNSubjects({
      bestOptionalCount: 1,
      subjects: [
        { subjectCode: "ENG", isCompulsory: true, obtainedMarks: 80, maxMarks: 100 },
        { subjectCode: "MAT", isCompulsory: true, obtainedMarks: 90, maxMarks: 100 },
        { subjectCode: "CS", isCompulsory: false, obtainedMarks: 95, maxMarks: 100 },
        { subjectCode: "ART", isCompulsory: false, obtainedMarks: 70, maxMarks: 100 },
      ],
    });
    expect(best).toEqual({
      totalObtained: 265,
      totalMax: 300,
      percentage: 88.33,
      includedSubjectCodes: ["ENG", "MAT", "CS"],
    });

    const cw = calculateComponentWeightedScore({
      subjectMaxMarks: 100,
      components: [
        { code: "TH", obtainedMarks: 56, maxMarks: 70, weightBps: 7000, attendanceStatus: "PRESENT" }, // 80% * 70% = 56
        { code: "PR", obtainedMarks: 27, maxMarks: 30, weightBps: 3000, attendanceStatus: "PRESENT" }, // 90% * 30% = 27 -> 83%
      ],
    });
    expect(cw).toMatchObject({ incomplete: false, percentage: 83, weightedObtainedMarks: 83 });

    const blocked = checkResultPublicationReadiness({
      pendingMarksCount: 1,
      unverifiedMarksCount: 2,
      incompleteStudentCount: 3,
      approvedResultVersionId: null,
      unresolvedRecheckingCount: 1,
    });
    expect(blocked.ready).toBe(false);
    expect(blocked.blockingReasons).toHaveLength(5);

    expect(isExamActionAllowedOffline("EXAM_ATTENDANCE_DRAFT")).toBe(true);
    expect(isExamActionAllowedOffline("MARKS_ENTRY_DRAFT")).toBe(true);
    expect(isExamActionAllowedOffline("RESULT_PUBLISH")).toBe(false);
    expect(isExamActionAllowedOffline("QUESTION_PAPER_APPROVE")).toBe(false);
    expect(isExamActionAllowedOffline("MARKS_LOCK")).toBe(false);

    expect(sanitizeExamCsvCell("=CMD()")).toBe(`"'=CMD()"`);
    const csv = buildExamCsvExport({
      headers: ["Roll", "Student", "Score"],
      rows: [["R-001", "Aarav \"Top\"", "=99"]],
    });
    expect(csv).toContain(`"R-001","Aarav ""Top""","'=99"`);
  });
});
