# 01 — Principal Website Audit & Role Comparison (Phase 06)

## Actual Role Definition
Audited directly from `packages/permissions/src/registry/role-registry.ts:1320-1450`:
- Role key: **`PRINCIPAL`** (`displayName: "Principal"`, `scope: "SCHOOL"` with school/branch context).
- Lives inside the existing shared school-branded app at **`/(principal)`** (no separate Principal APK).

## Key Role Differences (Source Registry)
| Capability | `SCHOOL_ADMIN` | `BRANCH_ADMIN` | `PRINCIPAL` |
| --- | --- | --- | --- |
| Primary Mobile Workspace | `/(admin)` | `/(branch)` | `/(principal)` |
| Result Approval & Publication | Yes | Calculate only (no publish) | **Yes** (`results.approve`, `results.publish`, `report_cards.publish`) |
| Teacher Performance Review | Via HR | Limited | **Yes** (`hr.performance.view`, `hr.performance.review`) |
| Lesson Plan & LMS Publish | Yes | Lesson plan approve | **Yes** (`lesson_plans.approve`, `courses.publish`, `quizzes.publish`) |
| Student Promotion / Transfer / Cert Approve | Yes | Cert issue only | **Yes** (`students.promote`, `students.transfer`, `approve_certificate`) |
| Fees Collect / Accounting / Payroll Disburse | Yes | Collect + expense create | **Excluded** |
| Website Builder / Billing / Roles Admin | Yes | Excluded | **Excluded** |
| Academic Session Create/Lock | Yes | View only | **View only** (`academic_sessions.view`) |

## Honest Backend Module Gaps
Verified directly under `apps/web/src/app/api/v1/school/`:
- **Present & wired:** `mobile/dashboards/principal`, `lms/lesson-plans` (+ `/review`), `lms/syllabus`, `lms/homework`, `examinations` (+ marks approve/calculate/approve/publish/report-card PDF), `attendance`, `timetables`, `leave`, `students`, `employees`, `calendar`, `notices`, `reports`.
- **Not present in backend API (`NOT_IN_EXISTING_BACKEND`, NOT fabricated):** `classroom observations`, `discipline`, `remedial classes`, `school inspection`, dedicated `parent complaints` API, and `PTM` API (pre-existing `school.parent_teacher_meetings.{view,manage}` omitted from `IMPLEMENTED` set).
