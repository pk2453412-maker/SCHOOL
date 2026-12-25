# Vice Principal approval workflow audit

## Permission boundary

The registry grants the Vice Principal assigned academic, timetable, attendance and leave review capabilities. It does not grant Principal-only examination result approval/publication, finance, payroll or broad HR authority. Existing approval hierarchy remains unchanged.

## Workflow status

| Workflow | Source contract | Authenticated request → decision → persistence → notification/history |
| --- | --- | --- |
| Teacher/staff leave | VP approvals screen and `leave.approve` capability are present; the UI also shows approval step/revision details. | BLOCKED: no isolated DB-backed applicant account or request. |
| Attendance corrections | VP approval workspace and attendance correction capability are present. | BLOCKED: no seeded correction request or isolated DB. |
| Academic/LMS lesson plan review | Existing VP academic screen and `school.lms.lesson_plans.approve` grant are present. | BLOCKED: no seeded submission or persistence check. |
| Examination review | Read/review routes are available where granted; no result publish action is exposed by the VP exam screen. | BLOCKED: no DB-backed result review evidence. Principal-only publication remains outside VP authority. |
| Timetable/substitution change | Substitution candidates and conflict feedback are shown; user confirmation is required before the existing POST mutation. | Component/API-mock test passes; persisted timetable/teacher synchronization is BLOCKED without DB. |
| General student/staff requests and document/profile corrections | Shared tasks/approval surfaces are permission-gated; applicable actions depend on existing backend route permissions. | BLOCKED: no authenticated test roles or request records. |

## End-to-end checks still required

For each supported workflow, create a synthetic request, verify applicant and attachment details, process or forward only when the existing role hierarchy permits, verify status/remarks/history and pending counts, then confirm applicant notifications. No production data or external messages were used in this phase.
