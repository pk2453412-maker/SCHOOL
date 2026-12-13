import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dbStore, mockState, resetMockLmsDb, SCHOOL_A, SESSION_A } from "./db-mock";
import { createDigitalClassroom } from "../../apps/web/src/server/lms/lms-content.service";
import {
  autosaveQuizAttemptAnswer,
  getQuizResultWithReleaseGuard,
  listAndCreateQuestionBank,
  listAndManageQuizzes,
  publishQuiz,
  startOrResumeStudentQuizAttempt,
  submitAndGradeQuizAttempt,
} from "../../apps/web/src/server/lms/lms-assignments-quizzes.service";
import { createDiscussionThreadOrReply, moderateDiscussion } from "../../apps/web/src/server/lms/lms-operations.service";
import { LMSDashboard } from "../../apps/web/src/features/lms/LMSDashboard";
import { QuizAttemptWorkspace } from "../../apps/web/src/features/lms/HomeworkQuizComponents";
import DevLmsPlaygroundPage from "../../apps/web/src/app/dev/lms/page";

const CLASS_A = "cccc1111-1111-4111-8111-111111111111";
const SUBJ_A = "dddd1111-1111-4111-8111-111111111111";
const BANK_A = "aaaa0000-0000-4000-8000-000000000001";
const STU_1 = "ffff1111-1111-4111-8111-111111111111";

describe("Phase 23 quizzes, timer security, discussions & React SSR UI", () => {
  beforeEach(() => {
    resetMockLmsDb();
    dbStore.academicClasses.set(CLASS_A, { id: CLASS_A, schoolId: SCHOOL_A, name: "Class VIII" });
    dbStore.subjects.set(SUBJ_A, { id: SUBJ_A, schoolId: SCHOOL_A, code: "MATH", name: "Mathematics" });
    dbStore.questionBanks.set(BANK_A, { id: BANK_A, schoolId: SCHOOL_A, academicClassId: CLASS_A, subjectId: SUBJ_A, code: "QBK-1", title: "Math Bank" });
    dbStore.students.set(STU_1, { id: STU_1, schoolId: SCHOOL_A, firstName: "Kabir", lastName: "Singh", admissionNumber: "ADM03" });
    dbStore.studentEnrollments.set("enr-3", { id: "enr-3", schoolId: SCHOOL_A, studentId: STU_1, academicSessionId: SESSION_A, status: "ACTIVE" });
  });

  it("hides answer keys on quiz start, locks server deadline across reloads, grades MCQ, and guards results", async () => {
    const q = await listAndCreateQuestionBank({
      questionBankId: BANK_A,
      subjectId: SUBJ_A,
      questionType: "SINGLE_CHOICE_MCQ",
      promptText: "Square root of 144?",
      maxMarks: 5,
      options: [
        { key: "A", text: "10", isCorrect: false },
        { key: "B", text: "12", isCorrect: true },
      ],
      explanation: "12 x 12 = 144",
    });

    const clr = await createDigitalClassroom({ academicSessionId: SESSION_A, academicClassId: CLASS_A, subjectId: SUBJ_A, title: "VIII-A Maths" });
    const qzRes = await listAndManageQuizzes({
      digitalClassroomId: clr.id,
      subjectId: SUBJ_A,
      academicSessionId: SESSION_A,
      quizType: "GRADED",
      title: "Roots Quiz",
      availableFromIso: new Date(Date.now() - 60_000).toISOString(),
      availableUntilIso: new Date(Date.now() + 3_600_000).toISOString(),
      durationMinutes: 15,
      feedbackReleasePolicy: "AFTER_SUBMISSION",
      questionVersionIds: [q.version.id],
    });
    await publishQuiz(qzRes.quiz.id as string);

    // Student starts attempt -> payload NEVER exposes isCorrect or explanation
    mockState.roleKeys = ["STUDENT"];
    mockState.schoolPermissions = [];
    mockState.scopedPermissions = [
      { permissionKey: "school.lms.quizzes.attempt", scopes: ["OWN"] },
      { permissionKey: "school.lms.discussions.participate", scopes: ["OWN"] },
    ];
    mockState.selfStudentId = STU_1;

    const session1 = await startOrResumeStudentQuizAttempt(qzRes.quiz.id as string);
    expect(JSON.stringify(session1.questions)).not.toContain("isCorrect");
    expect(JSON.stringify(session1.questions)).not.toContain("12 x 12 = 144");

    // Refresh / second start call reuses identical attemptId and server deadlineAtIso
    const session2 = await startOrResumeStudentQuizAttempt(qzRes.quiz.id as string);
    expect(session2.attemptId).toBe(session1.attemptId);
    expect(session2.deadlineAtIso).toBe(session1.deadlineAtIso);

    const optB = session1.questions[0]!.options.find((o) => o.optionText === "12")!;
    await autosaveQuizAttemptAnswer(session1.attemptId, {
      attemptQuestionId: session1.questions[0]!.attemptQuestionId,
      selectedOptionIds: [optB.id],
    });

    const quizRes = await submitAndGradeQuizAttempt(session1.attemptId);
    expect(Number(quizRes.totalMarks)).toBe(5);
    expect(quizRes.passed).toBe(true);

    // Expiring server deadline rejects subsequent manual autosave attempts
    dbStore.quizAttempts.set(session1.attemptId, {
      ...dbStore.quizAttempts.get(session1.attemptId),
      status: "IN_PROGRESS",
      deadlineAt: new Date(Date.now() - 120_000),
    });
    await expect(
      autosaveQuizAttemptAnswer(session1.attemptId, {
        attemptQuestionId: session1.questions[0]!.attemptQuestionId,
        selectedOptionIds: [optB.id],
      }),
    ).rejects.toThrow(/deadline/);

    // Release guard hides or reveals according to policy after submission
    dbStore.quizAttempts.set(session1.attemptId, {
      ...dbStore.quizAttempts.get(session1.attemptId),
      status: "GRADED",
    });
    const detail = await getQuizResultWithReleaseGuard(session1.attemptId);
    expect(detail.answersRevealed).toBe(true);
    expect(detail.breakdown[0]?.explanationText).toBe("12 x 12 = 144");

    // Discussions: student posts, moderator locks thread & blocks further student posts
    const thread = await createDiscussionThreadOrReply({
      digitalClassroomId: clr.id,
      title: "Need help on Q2",
      messageBody: "Can we clarify closure?",
    });
    mockState.roleKeys = ["SCHOOL_OWNER"];
    mockState.selfStudentId = null;
    mockState.schoolPermissions = ["school.lms.discussions.moderate"];
    await moderateDiscussion(thread.id as string, { action: "LOCKED", reason: "Resolved in class" });

    mockState.roleKeys = ["STUDENT"];
    mockState.schoolPermissions = [];
    mockState.selfStudentId = STU_1;
    await expect(createDiscussionThreadOrReply({ messageBody: "Post after lock" }, thread.id as string)).rejects.toThrow(/locked/);
  });

  it("renders React LMS dashboard & quiz workspace cleanly and disables /dev/lms in production", async () => {
    const dashHtml = renderToStaticMarkup(
      React.createElement(LMSDashboard, {
        overview: {
          accessMode: "SCHOOL_ADMIN",
          classroomsCount: 4,
          coursesCount: 3,
          publishedLessonsCount: 12,
          materialsCount: 18,
          assignmentsCount: 9,
          quizzesCount: 5,
          pendingGradingCount: 2,
          lmsStorageUsedBytes: 2_500_000,
        },
      }),
    );
    expect(dashHtml).toContain("Digital Classroom, Homework");
    expect(dashHtml).toContain("Published Lessons");

    const quizHtml = renderToStaticMarkup(
      React.createElement(QuizAttemptWorkspace, {
        quizTitle: "Chapter 1 Quiz",
        deadlineAtIso: new Date(Date.now() + 600_000).toISOString(),
        questions: [
          {
            attemptQuestionId: "aq-1",
            questionType: "SINGLE_CHOICE_MCQ",
            promptText: "Value of 3 squared?",
            marksHundredths: 200,
            options: [{ id: "o1", optionText: "9" }],
          },
        ],
      }),
    );
    expect(quizHtml).toContain("Server-authoritative deadline");
    expect(quizHtml).toContain("Value of 3 squared?");

    // Production guard on /dev/lms
    vi.stubEnv("NODE_ENV", "production");
    await expect(DevLmsPlaygroundPage()).rejects.toThrow();
    vi.unstubAllEnvs();
  });
});
