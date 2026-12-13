import { describe, expect, it } from "vitest";
import {
  buildLmsTabulationCsv,
  buildSubmissionRevision,
  calculateStudentLessonCompletion,
  calculateSyllabusCompletion,
  canPostInDiscussionThread,
  canRevealQuizAnswers,
  computeQuizAttemptDeadline,
  convertScoreToAssessmentComponent,
  deterministicShuffle,
  evaluateLmsMediaUploadPolicy,
  executeLmsBackgroundJob,
  gradeQuizObjectiveQuestion,
  LMS_QUEUE_NAME,
  parseHttpByteRange,
  sanitizeLessonBlocks,
  stripQuizAnswerKeys,
  summarizeAssignmentCohortMetrics,
  validateRubricTotals,
} from "../src/index";

describe("@arclivo/lms domain suite", () => {
  it("computes teacher syllabus completion weights accurately and isolates from student progress", () => {
    const syllabus = calculateSyllabusCompletion([
      {
        chapterId: "c1",
        weightPoints: 20,
        completedTopicsCount: 3,
        totalTopicsCount: 4,
        status: "IN_PROGRESS",
      },
      {
        chapterId: "c2",
        weightPoints: 80,
        completedTopicsCount: 2,
        totalTopicsCount: 2,
        status: "COMPLETED",
      },
    ]);
    expect(syllabus.completedChapters).toBe(1);
    expect(syllabus.completionPercentage).toBe(95);

    const student = calculateStudentLessonCompletion({
      openedLessonIds: ["l1", "l2", "l3"],
      explicitlyCompletedLessonIds: ["l1"],
      totalPublishedLessonsCount: 4,
    });
    expect(student.openedCount).toBe(3);
    expect(student.completedCount).toBe(1);
    expect(student.completionPercent).toBe(25);
  });

  it("sanitizes unsafe XSS tags/handlers/urls inside digital lesson blocks", () => {
    const blocks = sanitizeLessonBlocks([
      {
        id: "b1",
        type: "RICH_TEXT",
        order: 2,
        title: "<script>alert(1)</script>Rational Numbers",
        content: '<p onclick="steal()">Intro</p><iframe src="https://evil.test"></iframe>',
      },
      {
        id: "b2",
        type: "EXTERNAL_LINK",
        order: 1,
        url: "javascript:alert(1)",
      },
    ]);
    expect(blocks[0]?.id).toBe("b2");
    expect(blocks[0]?.url).toBeUndefined();
    expect(blocks[1]?.title).toBe("Rational Numbers");
    expect(blocks[1]?.content).not.toContain("onclick");
    expect(blocks[1]?.content).not.toContain("<iframe");
  });

  it("enforces HTTP Range streaming bounds and quota limits for VPS media storage", () => {
    const range = parseHttpByteRange("bytes=0-10485759", 50_000_000);
    expect("unsatisfiable" in range).toBe(false);
    if (!("unsatisfiable" in range)) {
      expect(range.start).toBe(0);
      expect(range.chunkLength).toBe(2 * 1024 * 1024);
      expect(range.isPartial).toBe(true);
    }
    expect("unsatisfiable" in parseHttpByteRange("bytes=60000000-70000000", 50_000_000)).toBe(true);

    expect(
      evaluateLmsMediaUploadPolicy({
        sizeBytes: 300 * 1024 * 1024,
        category: "VIDEO",
        usedSchoolBytes: 0,
        schoolQuotaBytes: 1_000_000_000,
        dailyUploadedBytes: 0,
      }).allowed,
    ).toBe(false);
  });

  it("validates assignment deadlines, grace period, resubmissions, rubrics, and Phase 22 conversion", () => {
    const due = new Date("2026-12-20T10:00:00.000Z");
    const lateSubmit = buildSubmissionRevision({
      action: "SUBMIT",
      previousRevisionNumber: 1,
      currentStatus: "DRAFT",
      responseText: "Completed solution",
      attachmentAssetIds: ["asset-1"],
      now: new Date("2026-12-20T10:30:00.000Z"),
      dueAt: due,
      gracePeriodMinutes: 15,
      allowLateSubmission: true,
      allowResubmission: false,
    });
    expect(lateSubmit.nextStatus).toBe("SUBMITTED_LATE");
    expect(lateSubmit.isLate).toBe(true);

    expect(() =>
      buildSubmissionRevision({
        action: "SUBMIT",
        previousRevisionNumber: 0,
        currentStatus: "NOT_STARTED",
        attachmentAssetIds: [],
        now: new Date("2026-12-20T10:30:00.000Z"),
        dueAt: due,
        gracePeriodMinutes: 10,
        allowLateSubmission: false,
        allowResubmission: false,
      }),
    ).toThrow(/deadline/);

    expect(
      validateRubricTotals({
        totalMaxMarks: 20,
        criteria: [
          { title: "Understanding", maxMarks: 8 },
          { title: "Accuracy", maxMarks: 7 },
          { title: "Presentation", maxMarks: 5 },
        ],
      }).valid,
    ).toBe(true);

    const converted = convertScoreToAssessmentComponent({
      obtainedMarksHundredths: 1850,
      sourceMaxMarksHundredths: 2000,
      targetComponentMaxMarksHundredths: 1000,
    });
    expect(converted.convertedHundredths).toBe(925);
  });

  it("protects quiz answer keys, locks deterministic order, computes server deadlines, and grades deterministically", () => {
    const safeQuestions = stripQuizAnswerKeys([
      {
        attemptQuestionId: "aq-1",
        questionVersionId: "qv-1",
        questionType: "SINGLE_CHOICE_MCQ",
        promptText: "2 + 2 = ?",
        marksHundredths: 200,
        displayOrder: 1,
        options: [
          { id: "o1", optionText: "3", isCorrect: false },
          { id: "o2", optionText: "4", isCorrect: true },
        ],
        correctOptionIds: ["o2"],
        explanation: "Arithmetic",
      },
    ]);
    expect(JSON.stringify(safeQuestions)).not.toContain("isCorrect");
    expect(JSON.stringify(safeQuestions)).not.toContain("Arithmetic");
    expect(
      canRevealQuizAnswers({
        quizType: "GRADED",
        feedbackReleasePolicy: "AFTER_TEACHER_PUBLISH",
        attemptStatus: "SUBMITTED",
        isResultPublished: false,
      }),
    ).toBe(false);
    expect(
      canRevealQuizAnswers({
        quizType: "GRADED",
        feedbackReleasePolicy: "AFTER_TEACHER_PUBLISH",
        attemptStatus: "GRADED",
        isResultPublished: true,
      }),
    ).toBe(true);

    const orderA = deterministicShuffle(["q1", "q2", "q3", "q4"], "attempt-seed-1");
    const orderB = deterministicShuffle(["q1", "q2", "q3", "q4"], "attempt-seed-1");
    expect(orderA).toEqual(orderB);

    const deadline = computeQuizAttemptDeadline({
      startedAt: new Date("2026-12-20T09:00:00.000Z"),
      durationMinutes: 30,
      extraTimeSeconds: 300,
      quizAvailableUntil: new Date("2026-12-20T10:00:00.000Z"),
    });
    expect(deadline.toISOString()).toBe("2026-12-20T09:35:00.000Z");

    const gradedMulti = gradeQuizObjectiveQuestion({
      question: {
        questionVersionId: "qv-2",
        questionType: "MULTIPLE_CHOICE_MCQ",
        promptText: "Prime numbers < 6",
        marksHundredths: 400,
        negativeMarksHundredths: 100,
        numericToleranceHundredths: null,
        correctOptionIds: ["a", "b", "c"],
        acceptedTextAnswers: [],
        numericAnswerHundredths: null,
        matchingPairs: null,
      },
      selectedOptionIds: ["a", "b"],
      allowPartialCredit: true,
      enableNegativeMarking: false,
    });
    expect(gradedMulti.awardedMarksHundredths).toBe(267);
  });

  it("enforces moderated discussion guards, factual analytics, CSV formula safety, and worker jobs", async () => {
    expect(
      canPostInDiscussionThread({
        isLocked: true,
        isParticipantEnrolledOrAssigned: true,
        isModerator: false,
      }).allowed,
    ).toBe(false);

    const analytics = summarizeAssignmentCohortMetrics({
      totalEligibleStudents: 40,
      submittedCount: 34,
      pendingGradingCount: 10,
      gradedCount: 24,
      lowEngagementStudentCount: 3,
    });
    expect(analytics.submissionRatePercent).toBe(85);

    const csv = buildLmsTabulationCsv(["Student", "Score"], [["=cmd|' /C calc'!A0", "92.5"]]);
    expect(csv).toContain(`"'=cmd|' /C calc'!A0"`);

    expect(LMS_QUEUE_NAME).toBe("arclivo-lms");
    const jobRes = await executeLmsBackgroundJob("lms.expire-timed-quiz-attempts", {
      schoolId: "62b5f211-2177-4e84-9d99-a138a4d94c82",
      actorUserId: "72b5f211-2177-4e84-9d99-a138a4d94c82",
      idempotencyKey: "expire-2026-12-20-01",
      requestedAtIso: "2026-12-20T10:00:00.000Z",
      params: { quizId: "q-1" },
    });
    expect(jobRes.status).toBe("COMPLETED");
  });
});
