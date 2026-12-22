# 01 — Vice Principal Website Audit & Permission Matrix (Phase 07)

## Actual Role Identifier & Scope
Audited directly from `packages/permissions/src/registry/role-registry.ts:1517-1575`:
- **Role key:** `VICE_PRINCIPAL`
- **Display name:** `Vice Principal`
- **Scope:** `SCHOOL` (with school/branch context switching via `school.workspace.switch_branch`)
- **Workspace location:** Dedicated `/(vice-principal)` route group inside the existing shared school-branded app (`apps/mobile`). **No separate Vice Principal APK.**

## Permission Comparison: `PRINCIPAL` vs `VICE_PRINCIPAL`
| Domain / Capability | `PRINCIPAL` | `VICE_PRINCIPAL` |
| --- | --- | --- |
| Dashboard / Activity / Calendar / Tasks / Search | Yes | Yes (`schoolOrBranch`) |
| `academic_sessions.view` | Yes | Yes (read-only; no create/lock) |
| `students.view` | Yes | Yes |
| `students.{update,promote,transfer,approve_certificate}` | Yes | **Excluded** |
| `guardians.view`, `admissions.{view,approve}` | Yes | **Excluded** |
| `teachers.view` | Yes | Yes (`/api/v1/school/teachers`) |
| `teachers.{assign,manage,manage_assignments}` | Yes | **Excluded** |
| `employees.view`, `hr.*` (recruitment, performance, HR reports) | Yes | **Excluded** (blocked from `/departments` & full HR profile) |
| `classes/sections/subjects/curriculum` | View + Manage | **View only** (Add Subject gated on `subjects.create \| subjects.manage`; Teacher Assignment dropdown uses `/api/v1/school/teachers`) |
| `timetable.{view,create,update,validate,approve,manage_overrides,manage_substitutions,export}` | Yes (+ generate, publish, manage) | Yes (no `generate`, `publish`, `manage`) |
| `academics.{manage_calendar,allocate_students,assign_teachers,assign_class_teachers,view_workload,reports}` | Yes (+ grades/streams/rooms/periods) | Yes (no structural config) |
| `attendance.{view,correct,approve,reports}` | Yes (+ mark, submit, finalize, reopen, policies) | Yes (no mark/submit/finalize/policies) |
| `leave.{view,apply,view_assigned,approve}` | Yes (+ cancel, reports) | Yes (no cancel/reports) |
| `examinations.view`, `results.view`, `school.exams.{view,marks.view,marks.review,results.review,reports.view}` | Yes (+ approve/publish/report cards) | **Review only** (no `approve_results`, `publish_results`, `report_cards.*`) |
| `school.lms.{view,lesson_plans.approve,discussions.moderate,progress.view,reports.view}` | Yes (+ publish courses/lessons/quizzes/homework) | Yes (no publish/grade/quiz manage) |
| `reports.view` | Yes (+ `school.reports.*` builder/export) | Legacy `reports.view` only (NO `school.reports.view`; dedicated Operational Reports Center avoids 403) |
| `school.cms.*`, `school.website.*`, `communication.*`, `school.announcements.*` | Yes | **Excluded** |
| `fees.*`, `finance.*`, `accounting.*`, `payroll.*`, `school.billing.*`, `school.roles.*` | Excluded | **Excluded** |

## Real Backend API Gate Findings & Phase 07 Upgrades Applied
- `/api/v1/mobile/dashboards/vice-principal` (`mobile-dashboards.service.ts:1694`): dedicated VP dashboard returning shifts, working-day flag, attendance summary, total student count, active substitutions, homework pending grading, absent teachers, daily slots, upcoming exams, and academic approvals.
- `/api/v1/school/reports` enforces `school.reports.view` (`VICE_PRINCIPAL` holds only legacy `reports.view`). Upgraded `app/(vice-principal)/reports.tsx` to call `/academics/reports`, `/attendance/dashboard`, `/attendance/export`, `/lms/analytics`, and `/lms/reports/export` (zero 403 traps) and gated `ReportsWorkspaceScreen` strictly on `school.reports.view`.
- `/api/v1/school/operations/dashboard` returns `OpsCard` rows (`label`, `value`, `subtitle`, `status === "AVAILABLE"`), matched cleanly in `app/(vice-principal)/departments.tsx`.
- `/api/v1/school/teachers` (`hrms-employee.service.ts:121`) enforces `teachers.view` (used both in VP Teachers & Allocation dropdown).
- `/api/v1/school/attendance/students/[id]/calendar` + `/api/v1/school/lms/analytics?studentId=` wired on `/(leadership)/students/[id].tsx`.
- `/api/v1/school/timetables/daily` (`GET` + `POST`) guarded with explicit `ConfirmationDialog` (`Confirm Substitution`) before mutation. **No `DELETE`/`PATCH` override cancellation endpoint exists.**

## Backend-Absent Modules (`NOT_IN_EXISTING_BACKEND`, Not Fabricated)
No API routes exist under `apps/web/src/app/api/v1/school/` for:
1. Classroom observations / rubrics
2. Student discipline / incidents
3. Dedicated parent complaints inbox (separate from `communication/inbox`)
4. School-leadership PTM scheduling API (`PTM` exists only as a calendar category; self-service meetings exist under `parent`/`teacher`)
5. Timetable override cancel / reassign (`DELETE`/`PATCH /api/v1/school/timetables/daily`)
6. School-wide task assignment / comments / completion mutations (`GET /api/v1/school/tasks` is a read-only computed inbox)
7. Facilities / maintenance API