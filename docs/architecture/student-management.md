# Phase 17 Architecture — Student Management System

## Overview
Arclivo School Cloud maintains one centralized, multi-tenant Student Management engine shared across all schools (`packages/students`, `apps/web/src/server/students/`, `apps/web/src/features/students/`, and unified `/portal/students/*`, `/portal/admissions/*`, and `/portal/guardians/*` routes inside `SchoolPortalLayout`).

## Permanent Student Master Record
- `students` stores permanent identity per tenant (`id`, `school_id`, `admission_number`, `first_name`, `middle_name`, `last_name`, `preferred_display_name`, `normalized_name`, `date_of_birth`, `gender`, `photo_asset_id`, `admission_date`, `status`, `current_branch_id`, `legacy_identifier`).
- Academic placements live separately in `student_enrollments` so progression from one academic session to the next preserves the same permanent Student ID and Admission Number across years.

## Lifecycle State Machine
Allowed lifecycle transitions (`ALLOWED_LIFECYCLE_TRANSITIONS` in `packages/students/src/policies/index.ts`):
- `PENDING_ADMISSION` -> `ACTIVE | WITHDRAWN | ARCHIVED`
- `ACTIVE` -> `ON_LEAVE | INACTIVE | TRANSFERRED | WITHDRAWN | GRADUATED`
- `ON_LEAVE` -> `ACTIVE | INACTIVE | TRANSFERRED | WITHDRAWN`
- `INACTIVE` -> `ACTIVE | WITHDRAWN | ARCHIVED`
- `TRANSFERRED` -> `ARCHIVED`
- `WITHDRAWN` -> `ACTIVE | ARCHIVED`
- `GRADUATED` -> `ARCHIVED`

All transitions append immutable entries in `student_status_history` recording `from_status`, `to_status`, `effective_date`, `reason`, and `actor_user_id`. Billable seat accounting counts `ACTIVE`, `ON_LEAVE`, and `PENDING_ADMISSION` students without cascade-deleting historical student records on branch/session archival or plan downgrades.

## Phase Scope Boundaries
Teacher/Employee HR (Phase 18), Class & Subject Setup (Phase 19 — integrated via `PHASE19_CLASS_PLACEMENT_CONTRACT` supporting `PENDING_PLACEMENT`), Attendance (Phase 20), Fees (Phase 21), Homework (Phase 22), Exams (Phase 23), and Full Student/Parent Self-Service Portals (Phase 28) remain cleanly separated and display explicit unavailable states in student profile tabs.
