import { beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { dbStore, resetMockExamDb, BRANCH_A, SCHOOL_A, SESSION_A, mockState } from "./db-mock";
import {
  createExamination,
  createExaminationType,
  createGradingScale,
  generateExaminationEligibilityAndCandidates,
} from "@/server/examinations/exams-setup-schedule.service";
import {
  applyGraceMarksModeration,
  previewAndConfirmMarksCsvImport,
  requestAndDecideMarksCorrection,
  runExaminationResultCalculation,
  saveBulkMarksEntries,
  transitionMarksSubmissionStatus,
} from "@/server/examinations/marks-results.service";

describe("Phase 22 — Marks Entry, CSV Import, Submission Lock, Grading, Weighted & Deterministic Result Calculation", () => {
  beforeEach(() => {
    resetMockExamDb();
  });

  it("blocks unauthorized teachers, distinguishes missing null from 0, preserves locked entries on CSV import, and detects INCOMPLETE status", async () => {
    const classId = randomUUID();
    const subjectId = randomUUID();
    const student1 = randomUUID();
    const student2 = randomUUID();
    const enr1 = randomUUID();
    const enr2 = randomUUID();

    dbStore.academicClasses.set(classId, { id: classId, schoolId: SCHOOL_A, code: "IX", name: "Class IX" });
    dbStore.subjects.set(subjectId, { id: subjectId, schoolId: SCHOOL_A, code: "ENG", name: "English" });
    dbStore.students.set(student1, { id: student1, schoolId: SCHOOL_A, admissionNumber: "0001", preferredDisplayName: "Ananya", status: "ACTIVE" });
    dbStore.students.set(student2, { id: student2, schoolId: SCHOOL_A, admissionNumber: "0002", preferredDisplayName: "Kabir", status: "ACTIVE" });
    dbStore.studentEnrollments.set(enr1, { id: enr1, schoolId: SCHOOL_A, studentId: student1, branchId: BRANCH_A, academicSessionId: SESSION_A, className: "Class IX", status: "ACTIVE", enrollmentDate: new Date("2026-04-01") });
    dbStore.studentEnrollments.set(enr2, { id: enr2, schoolId: SCHOOL_A, studentId: student2, branchId: BRANCH_A, academicSessionId: SESSION_A, className: "Class IX", status: "ACTIVE", enrollmentDate: new Date("2026-04-01") });

    const scale = await createGradingScale({
      code: "PCT-7",
      name: "Standard Scale",
      bands: [
        { gradeLabel: "A+", minScore: 90, maxScore: 100, maxExclusive: false, gradePoint: 10, isPassing: true, displayOrder: 1 },
        { gradeLabel: "A", minScore: 75, maxScore: 90, maxExclusive: true, gradePoint: 9, isPassing: true, displayOrder: 2 },
        { gradeLabel: "B", minScore: 50, maxScore: 75, maxExclusive: true, gradePoint: 7, isPassing: true, displayOrder: 3 },
        { gradeLabel: "C", minScore: 33, maxScore: 50, maxExclusive: true, gradePoint: 5, isPassing: true, displayOrder: 4 },
        { gradeLabel: "F", minScore: 0, maxScore: 33, maxExclusive: true, gradePoint: 0, isPassing: false, displayOrder: 5 },
      ],
    });
    const exType = await createExaminationType({ code: "ANN", name: "Annual", defaultPattern: "MARKS_BASED", defaultWeightBps: 10000 });
    const exam = await createExamination({
      branchId: BRANCH_A,
      academicSessionId: SESSION_A,
      examTypeId: exType.id,
      gradingScaleId: scale.id,
      code: "ANN-26",
      name: "Annual Exam",
      pattern: "MARKS_BASED",
      startDate: "2026-12-26",
      endDate: "2026-12-30",
      classes: [{ academicClassId: classId }],
      subjects: [
        {
          academicClassId: classId,
          subjectId,
          maxMarks: 100,
          passingMarks: 33,
          components: [{ code: "TH", name: "Theory", kind: "WRITTEN", maxMarks: 100, passingMarks: 33, weightBps: 10000 }],
        },
      ],
    });
    await generateExaminationEligibilityAndCandidates(exam.id, { assignRollNumbers: true });
    const compId = exam.examSubjects[0]!.components[0]!.id;

    // Unassigned teacher must fail assignment scope check
    mockState.roleKeys = ["TEACHER"];
    mockState.schoolPermissions = [];
    mockState.scopedPermissions = [{ permissionKey: "school.exams.marks.enter", scopes: ["ASSIGNED"] }];
    mockState.linkedEmployeeId = "emp-unassigned";
    await expect(
      saveBulkMarksEntries(exam.id, {
        componentId: compId,
        academicClassId: classId,
        entries: [{ studentId: student1, obtainedMarks: 82, attendanceStatus: "PRESENT" }],
      }),
    ).rejects.toMatchObject({ code: "TEACHER_NOT_ASSIGNED" });

    // Assigned teacher succeeds, rejects out-of-range marks (>100), preserves null (INCOMPLETE) on student2
    dbStore.teacherAcademicAssignments.set("taa-1", {
      id: "taa-1",
      schoolId: SCHOOL_A,
      branchId: BRANCH_A,
      academicSessionId: SESSION_A,
      employeeId: "emp-unassigned",
      academicClassId: classId,
      sectionId: null,
      teachingGroupId: null,
      subjectId,
      status: "ACTIVE",
      effectiveFrom: new Date("2025-01-01"),
      effectiveTo: null,
    });
    await expect(
      saveBulkMarksEntries(exam.id, {
        componentId: compId,
        academicClassId: classId,
        entries: [{ studentId: student1, obtainedMarks: 105, attendanceStatus: "PRESENT" }],
      }),
    ).rejects.toMatchObject({ code: "INVALID_MARKS_INPUT" });

    await saveBulkMarksEntries(exam.id, {
      componentId: compId,
      academicClassId: classId,
      submitForReview: true,
      entries: [
        { studentId: student1, obtainedMarks: 88, attendanceStatus: "PRESENT" },
        { studentId: student2, obtainedMarks: null, attendanceStatus: "NOT_MARKED" },
      ],
    });

    // Switch back to controller to approve & lock, calculate results, test locked CSV rejection + grace moderation + correction separation
    mockState.roleKeys = ["SCHOOL_OWNER"];
    mockState.schoolPermissions = (await import("./db-mock")).ALL_EXAM_OWNER_PERMISSIONS;
    const sub = [...dbStore.marksSubmissions.values()][0]!;
    await transitionMarksSubmissionStatus({ submissionId: String(sub.id), targetStatus: "LOCKED" }).catch(async () => {
      await transitionMarksSubmissionStatus({ submissionId: String(sub.id), targetStatus: "APPROVED" });
      await transitionMarksSubmissionStatus({ submissionId: String(sub.id), targetStatus: "LOCKED" });
    });

    // CSV import preserves leading zero & rejects locked overwrite
    const importBatch = await previewAndConfirmMarksCsvImport({
      examinationId: exam.id,
      fileName: "upload.csv",
      csvText: "admission_number,subject_code,component_code,obtained_marks,assessment_status,remarks\n0001,ENG,TH,95,PRESENT,TryOverwrite\n",
      confirmImport: true,
    });
    expect(importBatch.invalidRows).toBe(1);
    expect(importBatch.importedRows).toBe(0);

    // Calculation produces version without auto-publishing and classifies student2 null marks as INCOMPLETE (not FAIL)
    const calcRun = await runExaminationResultCalculation(exam.id);
    expect(calcRun.version.isPublished).toBe(false);
    const results = [...dbStore.studentExaminationResults.values()];
    const s1Res = results.find((r) => r.studentId === student1)!;
    const s2Res = results.find((r) => r.studentId === student2)!;
    expect(s1Res.status).toBe("PASS");
    expect(s2Res.status).toBe("INCOMPLETE");

    // Grace marks respect policy limit & preserve obtainedMarks
    const entry1 = [...dbStore.marksEntries.values()].find((m) => m.studentId === student1)!;
    await applyGraceMarksModeration({ marksEntryId: String(entry1.id), graceMarks: 2, reason: "Board moderation review" });
    expect(Number(dbStore.marksEntries.get(String(entry1.id))?.obtainedMarks)).toBe(88);

    // Locked marks correction requires non-requester approver
    mockState.userId = "teacher-requester";
    const corrReq = await requestAndDecideMarksCorrection({
      marksEntryId: String(entry1.id),
      proposedMarks: 91,
      reason: "Recounted theory page 4 total",
    });
    mockState.userId = "principal-approver";
    const applied = await requestAndDecideMarksCorrection({ decision: "APPROVED", decisionNotes: "Verified answer sheet" }, corrReq.id);
    expect(applied.status).toBe("APPLIED");
    expect(Number(dbStore.marksEntries.get(String(entry1.id))?.obtainedMarks)).toBe(91);
  });
});
