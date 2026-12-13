import { calculateSyllabusCompletion } from "../syllabus/index";
import { sanitizeLessonBlocks } from "../lessons/index";
import { parseHttpByteRange } from "../videos/index";
import { buildSubmissionRevision } from "../submissions/index";
import { validateRubricTotals } from "../rubrics/index";
import { convertScoreToAssessmentComponent } from "../grading/index";
import { computeQuizAttemptDeadline, gradeQuizObjectiveQuestion } from "../attempts/index";
import { deterministicShuffle, stripQuizAnswerKeys } from "../quizzes/index";
import { calculateStudentLessonCompletion } from "../progress/index";
import { summarizeAssignmentCohortMetrics } from "../analytics/index";
import { buildLmsTabulationCsv } from "../reports/index";
import { evaluateLmsMediaUploadPolicy } from "../policies/index";

export const lmsDomainEngine = {
  calculateSyllabusCompletion,
  sanitizeLessonBlocks,
  parseHttpByteRange,
  buildSubmissionRevision,
  validateRubricTotals,
  convertScoreToAssessmentComponent,
  computeQuizAttemptDeadline,
  gradeQuizObjectiveQuestion,
  deterministicShuffle,
  stripQuizAnswerKeys,
  calculateStudentLessonCompletion,
  summarizeAssignmentCohortMetrics,
  buildLmsTabulationCsv,
  evaluateLmsMediaUploadPolicy,
};
