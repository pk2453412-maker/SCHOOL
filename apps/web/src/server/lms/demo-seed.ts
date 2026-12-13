import "server-only";
import { sanitizeLessonBlocks } from "@arclivo/lms/lessons";
import { computeQuizAttemptDeadline } from "@arclivo/lms/attempts";
import type { Prisma } from "@arclivo/database/client";

export interface LmsMultiSchoolDemoScenario {
  schoolName: string;
  boardPattern: string;
  classroomsCreated: number;
  coursesPublished: number;
  assignmentsCreated: number;
  quizzesCreated: number;
}

/**
 * Provides deterministic, tenant-isolated Phase 23 multi-school preview/seed fixtures
 * across three distinct school configurations for /dev/lms and Phase 23 integration testing.
 */
export function buildMultiSchoolLmsSimulation(): LmsMultiSchoolDemoScenario[] {
  return [
    {
      schoolName: "Greenwood Academy (Primary & Middle School)",
      boardPattern: "Daily Homework + Rubric Projects + Practice Quizzes",
      classroomsCreated: 6,
      coursesPublished: 4,
      assignmentsCreated: 8,
      quizzesCreated: 3,
    },
    {
      schoolName: "Riverside Public School (Secondary Assessment Pattern)",
      boardPattern: "Syllabus Modules + Practical Worksheets + Timed Chapter Tests",
      classroomsCreated: 8,
      coursesPublished: 6,
      assignmentsCreated: 10,
      quizzesCreated: 5,
    },
    {
      schoolName: "Northstar International School (Competency & Mastery Pattern)",
      boardPattern: "Structured Lessons + Video Resources + Weighted Quiz Mastery",
      classroomsCreated: 5,
      coursesPublished: 5,
      assignmentsCreated: 7,
      quizzesCreated: 4,
    },
  ];
}

export async function seedPhase23LmsForSchool(
  tx: Prisma.TransactionClient,
  input: {
    schoolId: string;
    branchId: string;
    academicSessionId: string;
    academicClassId: string;
    subjectId: string;
    employeeId?: string | null;
    actorUserId: string;
  },
): Promise<{ classroomId: string; courseId: string; assignmentId: string; quizId: string }> {
  const existingClassroom = await tx.digitalClassroom.findFirst({
    where: { schoolId: input.schoolId, academicSessionId: input.academicSessionId },
    select: { id: true },
  });

  const classroom = existingClassroom
    ? existingClassroom
    : await tx.digitalClassroom.create({
        data: {
          schoolId: input.schoolId,
          branchId: input.branchId,
          academicSessionId: input.academicSessionId,
          academicClassId: input.academicClassId,
          subjectId: input.subjectId,
          primaryTeacherEmpId: input.employeeId ?? null,
          code: "CLS-LMS-DEMO1",
          title: "Class VIII Mathematics Digital Classroom",
        },
        select: { id: true },
      });

  const existingCourse = await tx.learningCourse.findFirst({
    where: { schoolId: input.schoolId, academicSessionId: input.academicSessionId },
    select: { id: true },
  });

  const course = existingCourse
    ? existingCourse
    : await tx.learningCourse.create({
        data: {
          schoolId: input.schoolId,
          branchId: input.branchId,
          academicSessionId: input.academicSessionId,
          classroomId: classroom.id,
          academicClassId: input.academicClassId,
          subjectId: input.subjectId,
          createdByEmployeeId: input.employeeId ?? null,
          code: "CRS-DEMO-001",
          title: "Algebra & Rational Numbers Foundation",
          description: "Structured NCERT-aligned conceptual walkthroughs, notes, and practice quizzes.",
          status: "PUBLISHED",
          publishedAt: new Date(),
        },
        select: { id: true },
      });

  const existingLesson = await tx.digitalLesson.findFirst({
    where: { schoolId: input.schoolId, courseId: course.id },
    select: { id: true },
  });
  if (!existingLesson) {
    const lesson = await tx.digitalLesson.create({
      data: {
        schoolId: input.schoolId,
        courseId: course.id,
        code: "LSN-DEMO-001",
        title: "Properties of Rational Numbers",
        summary: "Closure, commutativity, associativity, and distributive laws.",
        status: "PUBLISHED",
        publishedAt: new Date(),
        createdByUserId: input.actorUserId,
      },
      select: { id: true },
    });
    const rev = await tx.lessonRevision.create({
      data: {
        schoolId: input.schoolId,
        lessonId: lesson.id,
        revisionNumber: 1,
        blocksJson: sanitizeLessonBlocks([
          { id: "blk-1", type: "HEADING", order: 1, title: "Learning Objectives" },
          { id: "blk-2", type: "PARAGRAPH", order: 2, content: "Verify closure properties under addition and multiplication." },
        ]) as unknown as object,
        isApproved: true,
        authoredById: input.actorUserId,
        approvedById: input.actorUserId,
      },
      select: { id: true },
    });
    await tx.digitalLesson.update({
      where: { id_schoolId: { id: lesson.id, schoolId: input.schoolId } },
      data: { publishedRevisionId: rev.id },
    });
  }

  const existingAssignment = await tx.assignment.findFirst({
    where: { schoolId: input.schoolId, academicSessionId: input.academicSessionId },
    select: { id: true },
  });

  const due = new Date(Date.now() + 5 * 86_400_000);
  const assignment = existingAssignment
    ? existingAssignment
    : await tx.assignment.create({
        data: {
          schoolId: input.schoolId,
          branchId: input.branchId,
          academicSessionId: input.academicSessionId,
          classroomId: classroom.id,
          academicClassId: input.academicClassId,
          subjectId: input.subjectId,
          createdByEmployeeId: input.employeeId ?? null,
          assignmentType: "HOMEWORK",
          isDailyHomework: true,
          title: "Exercise 1.2 — Number Line Representation",
          instructions: "Solve problems 1 to 5 in your notebook and submit PDF or clear photo.",
          submissionMode: "PDF",
          maxMarks: 20,
          assignedDate: new Date(),
          dueAt: due,
          allowLateSubmission: true,
          gracePeriodMinutes: 60,
          status: "PUBLISHED",
          publishedAt: new Date(),
        },
        select: { id: true },
      });

  const existingQuiz = await tx.quiz.findFirst({
    where: { schoolId: input.schoolId, academicSessionId: input.academicSessionId },
    select: { id: true },
  });
  const availableUntil = new Date(Date.now() + 7 * 86_400_000);
  const quiz = existingQuiz
    ? existingQuiz
    : await tx.quiz.create({
        data: {
          schoolId: input.schoolId,
          branchId: input.branchId,
          academicSessionId: input.academicSessionId,
          classroomId: classroom.id,
          courseId: course.id,
          academicClassId: input.academicClassId,
          subjectId: input.subjectId,
          code: "QZ-DEMO-001",
          title: "Chapter 1 Concept Check Quiz",
          instructions: "Timed self-assessment on rational number properties.",
          quizType: "CHAPTER_TEST",
          maxMarks: 10,
          passingMarks: 4,
          durationMinutes: 20,
          attemptLimit: 2,
          availableFrom: new Date(),
          availableUntil,
          status: "PUBLISHED",
          createdByUserId: input.actorUserId,
        },
        select: { id: true },
      });

  // Compute deterministic deadline check cleanly for diagnostic sanity
  computeQuizAttemptDeadline({
    startedAt: new Date(),
    durationMinutes: 20,
    extraTimeSeconds: 0,
    quizAvailableUntil: availableUntil,
  });

  return {
    classroomId: classroom.id,
    courseId: course.id,
    assignmentId: assignment.id,
    quizId: quiz.id,
  };
}
