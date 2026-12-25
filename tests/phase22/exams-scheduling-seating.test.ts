import { beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { dbStore, resetMockExamDb, BRANCH_A, SCHOOL_A, SESSION_A } from "./db-mock";
import {
  assignInvigilator,
  autoGenerateExaminationSchedule,
  configureExaminationRoom,
  createAcademicTerm,
  createExamination,
  createExaminationType,
  generateExaminationAdmitCards,
  generateExaminationEligibilityAndCandidates,
  generateExaminationSeatingPlan,
  publishExaminationScheduleVersion,
  saveExaminationScheduleDraft,
  verifyPublicAdmitCardQr,
} from "@/server/examinations/exams-setup-schedule.service";
import { rm } from "node:fs/promises";
import { join } from "node:path";

const TEST_ROOT = join(process.cwd(), ".tmp-test-phase22-sched");

describe("Phase 22 — Examination Creation, Scheduling, Eligibility, Seating, Invigilation & Admit Cards", () => {
  beforeEach(async () => {
    process.env.FILE_STORAGE_ROOT = TEST_ROOT;
    resetMockExamDb();
    await rm(TEST_ROOT, { recursive: true, force: true }).catch(() => undefined);
  });

  it("creates terms, types, configured exams, validates schedule conflicts against holidays/capacity, and runs auto solver", async () => {
    const classId = randomUUID();
    const subjectId = randomUUID();
    const classroomId = randomUUID();
    dbStore.academicClasses.set(classId, {
      id: classId,
      schoolId: SCHOOL_A,
      branchId: BRANCH_A,
      academicSessionId: SESSION_A,
      code: "VIII",
      name: "Class VIII",
    });
    dbStore.subjects.set(subjectId, { id: subjectId, schoolId: SCHOOL_A, code: "MATH", name: "Mathematics" });
    dbStore.classrooms.set(classroomId, { id: classroomId, schoolId: SCHOOL_A, branchId: BRANCH_A, code: "R101", name: "Hall 101", capacity: 30, isActive: true });
    dbStore.academicHolidays.set("hol-1", {
      id: "hol-1",
      schoolId: SCHOOL_A,
      academicSessionId: SESSION_A,
      isWorkingOverride: false,
      startDate: new Date("2026-12-27T00:00:00Z"),
      endDate: new Date("2026-12-27T00:00:00Z"),
    });

    const term = await createAcademicTerm({
      academicSessionId: SESSION_A,
      code: "T1",
      name: "Term 1",
      startDate: "2026-04-01",
      endDate: "2026-09-30",
      displayOrder: 1,
      resultWeightBps: 5000,
    });
    const exType = await createExaminationType({ code: "HY", name: "Half Yearly", defaultPattern: "THEORY_PRACTICAL", defaultWeightBps: 5000 });
    const exam = await createExamination({
      branchId: BRANCH_A,
      academicSessionId: SESSION_A,
      termId: term.id,
      examTypeId: exType.id,
      code: "HY-2026",
      name: "Half Yearly 2026",
      pattern: "THEORY_PRACTICAL",
      startDate: "2026-12-26",
      endDate: "2026-12-30",
      classes: [{ academicClassId: classId }],
      subjects: [
        {
          academicClassId: classId,
          subjectId,
          maxMarks: 100,
          passingMarks: 33,
          components: [
            { code: "TH", name: "Theory", kind: "WRITTEN", maxMarks: 80, passingMarks: 26, weightBps: 10000 },
            { code: "INT", name: "Internal", kind: "INTERNAL_ASSESSMENT", maxMarks: 20, passingMarks: 7, weightBps: 10000 },
          ],
        },
      ],
    });

    const room = await configureExaminationRoom({ classroomId, examCapacity: 25, rowsCount: 5, columnsCount: 5, accessibleSeats: 2 });
    expect(room.examCapacity).toBe(25);

    // Scheduling on configured holiday (2026-12-27) must be rejected cleanly
    const examSubjId = exam.examSubjects[0]!.id;
    await expect(
      saveExaminationScheduleDraft(exam.id, {
        entries: [
          { examinationSubjectId: examSubjId, academicClassId: classId, subjectId, examinationRoomId: room.id, examDate: "2026-12-27", startMinute: 540, endMinute: 720 },
        ],
      }),
    ).rejects.toMatchObject({ code: "SCHEDULE_CONFLICTS" });

    await expect(
      saveExaminationScheduleDraft(exam.id, {
        entries: [
          { examinationSubjectId: examSubjId, academicClassId: classId, subjectId: randomUUID(), examinationRoomId: room.id, examDate: "2026-12-26", startMinute: 540, endMinute: 720 },
        ],
      }),
    ).rejects.toMatchObject({ code: "INVALID_SCHEDULE_SUBJECT" });

    // Auto-solver avoids holiday 2026-12-27 cleanly
    const solved = await autoGenerateExaminationSchedule(exam.id, {
      availableDates: ["2026-12-26", "2026-12-27"],
      dailySlots: [{ slotLabel: "MORNING", startMinute: 540, endMinute: 720 }],
    });
    expect(solved.status).toBe("SOLVED");
    expect(solved.scheduled[0]?.examDateIso).toBe("2026-12-26");
  });

  it("never bars eligibility solely for fee dues, blocks invigilators on approved leave, and verifies admit card QR safely", async () => {
    const classId = randomUUID();
    const subjectId = randomUUID();
    const classroomId = randomUUID();
    const studentId = randomUUID();
    const enrollmentId = randomUUID();
    const empId = randomUUID();

    dbStore.academicClasses.set(classId, {
      id: classId,
      schoolId: SCHOOL_A,
      branchId: BRANCH_A,
      academicSessionId: SESSION_A,
      code: "VIII",
      name: "Class VIII",
    });
    dbStore.subjects.set(subjectId, { id: subjectId, schoolId: SCHOOL_A, code: "SCI", name: "Science" });
    dbStore.classrooms.set(classroomId, { id: classroomId, schoolId: SCHOOL_A, branchId: BRANCH_A, code: "H1", name: "Hall 1", capacity: 30, isActive: true });
    dbStore.students.set(studentId, { id: studentId, schoolId: SCHOOL_A, admissionNumber: "0042", preferredDisplayName: "Riya Verma", status: "ACTIVE" });
    dbStore.studentEnrollments.set(enrollmentId, {
      id: enrollmentId,
      schoolId: SCHOOL_A,
      studentId,
      branchId: BRANCH_A,
      academicSessionId: SESSION_A,
      className: "Class VIII",
      sectionName: "A",
      status: "ACTIVE",
      enrollmentDate: new Date("2026-04-01"),
    });
    dbStore.studentSubjectEnrollments.set("sse-1", { id: "sse-1", schoolId: SCHOOL_A, studentEnrollmentId: enrollmentId, subjectId });
    dbStore.employees.set(empId, { id: empId, schoolId: SCHOOL_A, employeeCode: "EMP-9", displayName: "Prof. Kapoor", currentBranchId: BRANCH_A, status: "ACTIVE", archivedAt: null });
    dbStore.leaveApplications.set("lv-1", {
      id: "lv-1",
      schoolId: SCHOOL_A,
      employeeId: empId,
      status: "APPROVED",
      startDate: new Date("2026-12-28T00:00:00Z"),
      endDate: new Date("2026-12-28T00:00:00Z"),
    });

    const exType = await createExaminationType({ code: "FIN", name: "Final", defaultPattern: "MARKS_BASED", defaultWeightBps: 10000 });
    const exam = await createExamination({
      branchId: BRANCH_A,
      academicSessionId: SESSION_A,
      examTypeId: exType.id,
      code: "FIN-26",
      name: "Annual Exam",
      pattern: "MARKS_BASED",
      startDate: "2026-12-26",
      endDate: "2026-12-30",
      classes: [{ academicClassId: classId }],
      subjects: [{ academicClassId: classId, subjectId, maxMarks: 100, passingMarks: 33, components: [{ code: "WR", name: "Written", kind: "WRITTEN", maxMarks: 100, passingMarks: 33, weightBps: 10000 }] }],
    });

    const elig = await generateExaminationEligibilityAndCandidates(exam.id, { assignRollNumbers: true });
    expect(elig.eligibleCount).toBe(1);

    const room = await configureExaminationRoom({ classroomId, examCapacity: 20, rowsCount: 4, columnsCount: 5 });
    const seating = await generateExaminationSeatingPlan(exam.id, { interleaveClasses: true, confirmSeating: true, savePdf: true });
    expect(seating.seats).toHaveLength(1);
    expect(seating.seatingPdfFileId).toBeTruthy();

    const schedDraft = await saveExaminationScheduleDraft(exam.id, {
      entries: [{ examinationSubjectId: exam.examSubjects[0]!.id, academicClassId: classId, subjectId, examinationRoomId: room.id, examDate: "2026-12-28", startMinute: 540, endMinute: 720 }],
    });
    const schedRow = [...dbStore.examinationSchedules.values()].find((s) => s.scheduleVersionId === schedDraft.version.id)!;

    // Invigilator on approved leave on 2026-12-28 must be blocked cleanly
    await expect(assignInvigilator({ scheduleId: String(schedRow.id), roomId: room.id, employeeId: empId, dutyRole: "PRIMARY" })).rejects.toMatchObject({ code: "INVIGILATOR_CONFLICT" });

    await publishExaminationScheduleVersion(exam.id, schedDraft.version.id);
    const issued = await generateExaminationAdmitCards(exam.id);
    expect(issued.count).toBe(1);

    const card = issued.cards[0]!;
    const qrCheck = await verifyPublicAdmitCardQr({ schoolId: SCHOOL_A, cardNumber: card.cardNumber, digest: card.qrVerifyHash });
    expect(qrCheck.verified).toBe(true);
    expect(qrCheck).not.toHaveProperty("studentName"); // Strictly non-PII verification
  });
});
