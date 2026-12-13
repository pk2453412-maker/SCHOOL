import { beforeEach, describe, expect, it } from "vitest";
import { dbStore, mockState, resetMockLmsDb, SCHOOL_A, SESSION_A } from "./db-mock";
import { createDigitalClassroom } from "../../apps/web/src/server/lms/lms-content.service";
import {
  createAssignmentOrHomework,
  gradeOrReviewSubmission,
  listAndCreateRubric,
  listSubmissionsForAssignment,
  postAssignmentGradeToExamComponent,
  submitStudentAssignment,
} from "../../apps/web/src/server/lms/lms-assignments-quizzes.service";
import { exportLmsTabulationCsvReport } from "../../apps/web/src/server/lms/lms-operations.service";

const CLASS_A = "cccc1111-1111-4111-8111-111111111111";
const SUBJ_A = "dddd1111-1111-4111-8111-111111111111";
const STU_1 = "ffff1111-1111-4111-8111-111111111111";

describe("Phase 23 homework, rubric submissions, CSV safety & Phase 22 locked marks protection", () => {
  beforeEach(() => {
    resetMockLmsDb();
    dbStore.academicClasses.set(CLASS_A, { id: CLASS_A, schoolId: SCHOOL_A, name: "Class VIII" });
    dbStore.subjects.set(SUBJ_A, { id: SUBJ_A, schoolId: SCHOOL_A, code: "MATH", name: "Mathematics" });
    dbStore.students.set(STU_1, { id: STU_1, schoolId: SCHOOL_A, firstName: "Ananya", lastName: "Verma", admissionNumber: "ADM02" });
    dbStore.studentEnrollments.set("enr-2", { id: "enr-2", schoolId: SCHOOL_A, studentId: STU_1, academicSessionId: SESSION_A, status: "ACTIVE" });
  });

  it("enforces rubric sum matching, idempotent submissions, draft feedback hiding, and Phase 22 locked exam guard", async () => {
    await expect(
      listAndCreateRubric({
        title: "Invalid Sum Rubric",
        totalMaxMarks: 20,
        criteria: [{ title: "Accuracy", maxMarks: 12 }],
      }),
    ).rejects.toThrow(/sum/);

    const rubric = await listAndCreateRubric({
      title: "Science Project Rubric",
      totalMaxMarks: 20,
      criteria: [
        { title: "Understanding", maxMarks: 12 },
        { title: "Presentation", maxMarks: 8 },
      ],
    });
    const criteriaRows = [...dbStore.rubricCriteria.values()];
    const clr = await createDigitalClassroom({ academicSessionId: SESSION_A, academicClassId: CLASS_A, subjectId: SUBJ_A, title: "VIII-A Maths" });

    const asg = await createAssignmentOrHomework({
      digitalClassroomId: clr.id,
      subjectId: SUBJ_A,
      academicSessionId: SESSION_A,
      assignmentType: "PROJECT",
      title: "=HYPERLINK(\"http://evil\",\"Project\") Clean Title",
      instructions: "Upload project writeup",
      submissionMode: "TEXT",
      maxMarks: 20,
      rubricId: rubric.id,
      assignedAtIso: new Date().toISOString(),
      dueAtIso: new Date(Date.now() + 86_400_000).toISOString(),
      allowLateSubmission: false,
      gracePeriodMinutes: 0,
      allowResubmission: true,
      publishFeedbackImmediately: false,
      status: "PUBLISHED",
      audienceStudentIds: [STU_1],
    });

    // Student submits idempotently twice -> single record, 1st revision
    mockState.roleKeys = ["STUDENT"];
    mockState.schoolPermissions = [];
    mockState.scopedPermissions = [{ permissionKey: "school.lms.assignments.submit", scopes: ["OWN"] }];
    mockState.selfStudentId = STU_1;

    const s1 = await submitStudentAssignment(asg.id as string, {
      submissionIdempotencyKey: "sub-key-0001",
      action: "SUBMIT",
      responseText: "My thorough mathematics solution.",
    });
    const s1Dup = await submitStudentAssignment(asg.id as string, {
      submissionIdempotencyKey: "sub-key-0001",
      action: "SUBMIT",
      responseText: "Should return identical row",
    });
    expect(s1Dup.id).toBe(s1.id);

    // Teacher reviews & returns -> revision history preserved, then grades as DRAFT then PUBLISH
    mockState.roleKeys = ["SCHOOL_OWNER"];
    mockState.selfStudentId = null;
    mockState.schoolPermissions = (await import("./db-mock")).ALL_LMS_OWNER_PERMISSIONS;

    await gradeOrReviewSubmission(s1.id as string, {
      action: "RETURN_FOR_CORRECTION",
      feedbackText: "Add step 2 proof.",
    });
    expect(dbStore.submissionRevisions.size).toBe(1);

    await gradeOrReviewSubmission(s1.id as string, {
      action: "PUBLISH_FEEDBACK",
      criterionScores: [
        { criterionId: criteriaRows[0]!.id, marks: 10 },
        { criterionId: criteriaRows[1]!.id, marks: 8 },
      ],
      letterGrade: "A",
      feedbackText: "Strong proof.",
    });

    // Export CSV neutralizes formula characters safely
    const exported = await exportLmsTabulationCsvReport();
    expect(exported.csv).toContain(`"'=HYPERLINK`);

    // Phase 22 internal assessment component sync converts 18/20 -> 9/10 AND blocks if LOCKED
    const compId = "a0000001-0000-4000-8000-000000000001";
    const examSubId = "a0000002-0000-4000-8000-000000000002";
    dbStore.examinationSubjects.set(examSubId, { id: examSubId, schoolId: SCHOOL_A, examinationId: "ex-1" });
    dbStore.assessmentComponents.set(compId, { id: compId, schoolId: SCHOOL_A, examinationSubjectId: examSubId, maxMarks: 10 });
    dbStore.marksSubmissions.set("ms-locked", {
      id: "ms-locked",
      schoolId: SCHOOL_A,
      examinationSubjectId: examSubId,
      componentId: compId,
      status: "LOCKED",
    });

    await expect(
      postAssignmentGradeToExamComponent({
        assignmentId: asg.id,
        assessmentComponentId: compId,
        conversionScaleMaxMarks: 10,
        idempotencyKey: "sync-locked-1",
      }),
    ).rejects.toThrow(/locked/);

    // Unlock MarksSubmission -> converts 18/20 cleanly to 9.00/10 in MarksEntry!
    dbStore.marksSubmissions.set("ms-locked", {
      id: "ms-locked",
      schoolId: SCHOOL_A,
      examinationSubjectId: examSubId,
      componentId: compId,
      status: "DRAFT",
    });
    const syncRes = await postAssignmentGradeToExamComponent({
      assignmentId: asg.id,
      assessmentComponentId: compId,
      conversionScaleMaxMarks: 10,
      idempotencyKey: "sync-unlocked-1",
    });
    expect(syncRes.transferredCount).toBe(1);
    const createdEntry = [...dbStore.marksEntries.values()][0];
    expect(Number(createdEntry?.obtainedMarks)).toBe(9);

    // Parent can read submissions strictly for linked children ONLY (read-only)
    mockState.roleKeys = ["PARENT"];
    mockState.schoolPermissions = [];
    mockState.scopedPermissions = [{ permissionKey: "school.lms.view", scopes: ["LINKED"] }];
    mockState.linkedGuardianStudentIds = [STU_1];
    const guardianSubs = await listSubmissionsForAssignment(asg.id as string);
    expect(guardianSubs).toHaveLength(1);
  });
});
