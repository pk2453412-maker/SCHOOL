import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { REPORT_CARD_TEMPLATE_PRESETS } from "@arclivo/examinations";
import { dbStore, mockState, resetMockExamDb, BRANCH_A, SCHOOL_A, SCHOOL_B, SESSION_A } from "./db-mock";
import {
  createExamination,
  createExaminationType,
  generateExaminationEligibilityAndCandidates,
  listExaminations,
} from "@/server/examinations/exams-setup-schedule.service";
import {
  approveResultVersion,
  generateAndExecutePromotions,
  listStudentExaminationResults,
  publishOrScheduleResultVersion,
  runExaminationResultCalculation,
  saveBulkMarksEntries,
  transitionMarksSubmissionStatus,
} from "@/server/examinations/marks-results.service";
import { cancelScheduledResultPublication } from "@/server/examinations/examinations-queries.service";
import {
  generateReportCardsForExamination,
  listOrSeedReportCardTemplates,
  verifyPublicReportCardQr,
} from "@/server/examinations/report-cards.service";
import { runThreeSchoolExaminationSimulation } from "@/server/examinations/demo-seed";
import { ExaminationDashboard } from "@/features/examinations/ExaminationDashboard";
import { CLIENT_REPORT_CARD_PRESETS } from "@/features/examinations/formatters";
import DevExaminationsPlaygroundPage from "@/app/dev/examinations/page";

const TEST_ROOT = join(process.cwd(), ".tmp-test-phase22-rc");

describe("Phase 22 — Approval Gate, Scheduled/Cancelled Release, 10 Report Card PDFs, Tenant Isolation & UI", () => {
  beforeEach(async () => {
    process.env.FILE_STORAGE_ROOT = TEST_ROOT;
    resetMockExamDb();
    await rm(TEST_ROOT, { recursive: true, force: true }).catch(() => undefined);
  });

  afterAll(async () => {
    await rm(TEST_ROOT, { recursive: true, force: true }).catch(() => undefined);
  });

  it("blocks publication before approval, honors cancelled schedule, generates private Report Card PDF + non-PII QR, enforces student/guardian/cross-school privacy", async () => {
    const classId = randomUUID();
    const subjectId = randomUUID();
    const sA1 = randomUUID();
    const sA2 = randomUUID();
    const enr1 = randomUUID();
    const enr2 = randomUUID();
    const toSession = randomUUID();

    dbStore.academicClasses.set(classId, { id: classId, schoolId: SCHOOL_A, code: "X", name: "Class X" });
    dbStore.subjects.set(subjectId, { id: subjectId, schoolId: SCHOOL_A, code: "MATH", name: "Mathematics" });
    dbStore.students.set(sA1, { id: sA1, schoolId: SCHOOL_A, admissionNumber: "A-01", preferredDisplayName: "Student One", status: "ACTIVE" });
    dbStore.students.set(sA2, { id: sA2, schoolId: SCHOOL_A, admissionNumber: "A-02", preferredDisplayName: "Student Two", status: "ACTIVE" });
    dbStore.studentEnrollments.set(enr1, { id: enr1, schoolId: SCHOOL_A, studentId: sA1, branchId: BRANCH_A, academicSessionId: SESSION_A, className: "Class X", sectionName: "A", status: "ACTIVE", enrollmentDate: new Date("2026-04-01") });
    dbStore.studentEnrollments.set(enr2, { id: enr2, schoolId: SCHOOL_A, studentId: sA2, branchId: BRANCH_A, academicSessionId: SESSION_A, className: "Class X", sectionName: "A", status: "ACTIVE", enrollmentDate: new Date("2026-04-01") });
    dbStore.academicSessions.set(toSession, { id: toSession, schoolId: SCHOOL_A, name: "2027-2028", status: "ACTIVE", isLocked: false });

    const exType = await createExaminationType({ code: "FIN", name: "Final", defaultPattern: "MARKS_BASED", defaultWeightBps: 10000 });
    const exam = await createExamination({
      branchId: BRANCH_A,
      academicSessionId: SESSION_A,
      examTypeId: exType.id,
      code: "X-FIN",
      name: "Class X Final",
      pattern: "MARKS_BASED",
      startDate: "2026-12-26",
      endDate: "2026-12-30",
      classes: [{ academicClassId: classId }],
      subjects: [{ academicClassId: classId, subjectId, maxMarks: 100, passingMarks: 33, components: [{ code: "WR", name: "Written", kind: "WRITTEN", maxMarks: 100, passingMarks: 33, weightBps: 10000 }] }],
    });
    await generateExaminationEligibilityAndCandidates(exam.id, { assignRollNumbers: true });
    await saveBulkMarksEntries(exam.id, {
      componentId: exam.examSubjects[0]!.components[0]!.id,
      academicClassId: classId,
      submitForReview: true,
      entries: [
        { studentId: sA1, obtainedMarks: 92, attendanceStatus: "PRESENT" },
        { studentId: sA2, obtainedMarks: 74, attendanceStatus: "PRESENT" },
      ],
    });
    const sub = [...dbStore.marksSubmissions.values()][0]!;
    await transitionMarksSubmissionStatus({ submissionId: String(sub.id), targetStatus: "APPROVED" });
    const calc = await runExaminationResultCalculation(exam.id);

    // Must block publication prior to approval
    await expect(publishOrScheduleResultVersion(exam.id, { resultVersionId: calc.version.id })).rejects.toMatchObject({ code: "RESULT_PUBLISH_BLOCKED" });

    // Student cannot see unpublished draft results
    mockState.roleKeys = ["STUDENT"];
    mockState.schoolPermissions = [];
    mockState.scopedPermissions = [{ permissionKey: "school.results.view.own", scopes: ["OWN"] }];
    mockState.selfStudentId = sA1;
    expect(await listStudentExaminationResults({ examinationId: exam.id })).toHaveLength(0);

    // Owner approves, schedules & cancels schedule cleanly, then publishes immediately
    mockState.roleKeys = ["SCHOOL_OWNER"];
    mockState.schoolPermissions = (await import("./db-mock")).ALL_EXAM_OWNER_PERMISSIONS;
    mockState.selfStudentId = null;
    await approveResultVersion(exam.id, { resultVersionId: calc.version.id, stepRole: "PRINCIPAL", decision: "APPROVED" });

    const scheduled = await publishOrScheduleResultVersion(exam.id, {
      resultVersionId: calc.version.id,
      scheduledForIso: new Date(Date.now() + 3_600_000).toISOString(),
    });
    const cancelled = await cancelScheduledResultPublication(scheduled.id, "Postponed review");
    expect(cancelled.status).toBe("CANCELLED");

    const published = await publishOrScheduleResultVersion(exam.id, { resultVersionId: calc.version.id });
    expect(published.status).toBe("PUBLISHED");

    // Seed all 10 templates & generate report cards
    const templates = await listOrSeedReportCardTemplates();
    expect(templates).toHaveLength(10);
    expect(CLIENT_REPORT_CARD_PRESETS).toHaveLength(10);
    expect(REPORT_CARD_TEMPLATE_PRESETS).toHaveLength(10);

    const rcGen = await generateReportCardsForExamination({ examinationId: exam.id, templateKey: "MODERN_ACADEMIC" });
    expect(rcGen.generatedCount).toBe(2);

    const qrRes = await verifyPublicReportCardQr({
      schoolId: SCHOOL_A,
      reportCardNumber: rcGen.cards[0]!.reportCardNumber,
      digest: rcGen.cards[0]!.qrVerifyHash,
    });
    expect(qrRes.verified).toBe(true);
    expect(qrRes).not.toHaveProperty("studentName");

    // Linked guardian sees ONLY linked child sA1, blocked from sA2
    mockState.roleKeys = ["PARENT"];
    mockState.schoolPermissions = [];
    mockState.scopedPermissions = [{ permissionKey: "school.results.view.linked", scopes: ["LINKED"] }];
    mockState.linkedGuardianStudentIds = [sA1];
    const guardianVisible = await listStudentExaminationResults({ examinationId: exam.id });
    expect(guardianVisible).toHaveLength(1);
    expect(guardianVisible[0]!.studentId).toBe(sA1);
    await expect(listStudentExaminationResults({ studentId: sA2 })).rejects.toMatchObject({ code: "FORBIDDEN" });

    // School B isolation check
    mockState.schoolId = SCHOOL_B;
    mockState.schoolPermissions = (await import("./db-mock")).ALL_EXAM_OWNER_PERMISSIONS;
    mockState.linkedGuardianStudentIds = [];
    expect(await listExaminations()).toHaveLength(0);

    // Promotion recommendations require explicit confirmation
    mockState.schoolId = SCHOOL_A;
    const recs = await generateAndExecutePromotions({ examinationId: exam.id });
    expect(Array.isArray(recs) && recs.length).toBe(2);
    expect(dbStore.studentPromotions.size).toBe(0); // Never auto-promoted on result release

    await generateAndExecutePromotions({
      examinationId: exam.id,
      executePayload: {
        examinationId: exam.id,
        toSessionId: toSession,
        decisions: [{ recommendationId: (recs as Array<{ id: string }>)[0]!.id, status: "PROMOTION_APPROVED", targetClassName: "Class XI" }],
      },
    });
    expect(dbStore.studentPromotions.size).toBe(1);
  });

  it("renders 3-school demonstration & ExaminationDashboard UI cleanly and guards /dev/examinations in production", async () => {
    const sim = runThreeSchoolExaminationSimulation();
    expect(sim).toHaveLength(3);
    expect(sim.every((s) => s.isolatedFromPeers && s.reportCardTemplatesCount === 10)).toBe(true);

    const html = renderToStaticMarkup(
      React.createElement(ExaminationDashboard, {
        summary: {
          upcomingExaminations: 2,
          scheduledPapers: 6,
          marksCompletionPct: 80,
          marksSubmissionsPending: 1,
          resultsAwaitingApproval: 1,
          publishedResultsCount: 3,
          recentExaminations: [],
        },
      }),
    );
    expect(html).toContain("Upcoming Examinations");
    expect(html).toContain("80%");

    const prevEnv = process.env.NODE_ENV;
    (process.env as Record<string, string>).NODE_ENV = "production";
    await expect(DevExaminationsPlaygroundPage()).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    (process.env as Record<string, string>).NODE_ENV = prevEnv;
  });
});
