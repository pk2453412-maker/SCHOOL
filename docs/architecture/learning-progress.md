# Learning Progress & Analytics Architecture

Student progress (`lms_student_lesson_progress`, `calculateStudentLessonCompletion`) tracks distinct milestones: `firstOpenedAt` vs `explicitCompleted` (`completedAt`).

## Integrity Rules
- Opening a lesson alone does not count as lesson completion or mastery.
- Cohort analytics (`summarizeAssignmentCohortMetrics`) report actual denominators (submission rate, pending grading queue, syllabus coverage) without fabricating mastery scores or predicting psychological/IQ student classifications.
- Tabulation CSV exports escape spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
