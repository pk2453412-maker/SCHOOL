# Deterministic Quiz Grading & Release Architecture

Quiz grading (`gradeQuizObjectiveQuestion`, `lms_quiz_answers`, `lms_quiz_results`) separates objective auto-grading from manual subjective review.

## Scoring Guarantees
- Supports `SINGLE_CHOICE_MCQ`, `MULTIPLE_CHOICE_MCQ` (with configurable partial credit), `TRUE_FALSE`, `NUMERIC` tolerance, and normalized `FILL_IN_BLANK`.
- Negative marking only deducts points when explicitly enabled on the quiz (`negative_marking = true`).
- `SHORT_ANSWER`, `LONG_ANSWER`, and `MATCHING` set `pendingManualReview = true` and require authorized teacher review.
- `canRevealQuizAnswers` prevents answer leakage until `AFTER_SUBMISSION`, `IMMEDIATE_PRACTICE` (Practice quizzes), or explicit teacher publication.
