# Question Bank & Versioning Architecture

Question banks (`lms_question_banks`, `lms_questions`, `lms_question_versions`, `lms_question_options`) preserve immutable historical versions whenever an authorized teacher edits a question.

## Security & Access Control
- Visibility tiers: `AUTHOR_ONLY`, `DEPARTMENT`, and `SCHOOL_WIDE`.
- Teachers without `school.lms.questions.view_answers`, students, and guardians never receive `correctAnswerJson`, `explanationText`, or `isCorrect` fields in API payloads.
- Historical quiz attempts remain bound to the exact `question_version_id` used when started.
