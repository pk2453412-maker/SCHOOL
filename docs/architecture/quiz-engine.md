# Online Quiz Engine & Timer Security Architecture

Quizzes (`lms_quizzes`, `lms_quiz_versions`, `lms_quiz_questions`, `lms_quiz_attempts`, `lms_quiz_attempt_questions`) enforce strict server-authoritative timing and deterministic randomization.

## Attempt Guarantees
- `computeQuizAttemptDeadline` locks `deadlineAt = min(startedAt + durationSeconds + extraTimeSeconds, quiz.availableUntil)`. Browser reloads reuse the active `IN_PROGRESS` row and never reset timers.
- `deterministicShuffle` (SHA-256 seeded per attempt and question) freezes randomized question/option ordering across reconnects.
- `stripQuizAnswerKeys` omits all correct answers and explanations from `/api/v1/school/lms/quizzes/[id]/start` responses.
