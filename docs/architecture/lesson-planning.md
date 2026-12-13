# Teacher Lesson Planning & Optional Approval Architecture

Lesson plans (`lms_teacher_lesson_plans` + `lms_lesson_plan_activities`) support `DAILY`, `WEEKLY`, and `MONTHLY` granularities linked to subjects, chapters, and topics.

## Configurable Approvals
- `resolveLessonPlanNextStatus` supports optional HOD / Academic Coordinator review (`DRAFT` -> `SUBMITTED` -> `APPROVED` / `CHANGES_REQUESTED`) when `requiresApproval = true`, or auto-transitions routine plans when schools disable mandatory approvals.
- Marking a scheduled period ended never marks teaching as `COMPLETED` without explicit teacher confirmation (`completedAt`).
