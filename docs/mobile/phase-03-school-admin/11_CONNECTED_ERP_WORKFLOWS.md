# 11 — Connected ERP Workflows (Phase 03)

Because Docker Desktop engine (`dockerDesktopLinuxEngine`) was offline, live end-to-end PostgreSQL execution of the 14 connected workflows is **BLOCKED** pending local Docker startup. Source wiring status:

| # | Workflow | Source Wiring | Live E2E Status |
| --- | --- | --- | --- |
| 1 | Student Admission | `create.tsx` → `POST /api/v1/school/students` | BLOCKED (Docker offline) |
| 2 | Multiple Children / Siblings | `guardians/index.tsx` → `GET /api/v1/school/guardians/[id]` | BLOCKED (Docker offline) |
| 3 | Employee Onboarding | `people.tsx` → `/(hr)/add-employee` | BLOCKED (Docker offline) |
| 4 | Teacher Allocation | `academics/allocations.tsx` → `POST /api/v1/school/academics/teachers` | BLOCKED (Docker offline) |
| 5 | Timetable Publication | Daily viewer in `academics/timetable.tsx`; full builder web-first | BLOCKED (Docker offline) |
| 6 | Teacher Substitution | `academics/substitutes.tsx` → `POST /api/v1/school/timetables/daily` | BLOCKED (Docker offline) |
| 7 | Student Attendance | `attendance/index.tsx` → `POST /api/v1/school/attendance/students/bulk` | BLOCKED (Docker offline) |
| 8 | Attendance Correction | `approvals.tsx` → `POST /api/v1/school/attendance/corrections/[id]/decide` | BLOCKED (Docker offline) |
| 9 | ID Card Generation | `students/[id].tsx` + `documents/index.tsx` | BLOCKED (Docker offline) |
| 10 | Certificate Generation | `students/[id].tsx` + `documents/index.tsx` | BLOCKED (Docker offline) |
| 11 | Student Promotion | `students/promotions.tsx` → `promotions/{preview,execute}` (unit-tested) | BLOCKED (Docker offline) |
| 12 | Branch Transfer | `students/[id].tsx` → `POST /api/v1/school/students/[id]/transfer` | BLOCKED (Docker offline) |
| 13 | Bulk Import | Template download + export API wired; CSV/XLSX upload web-first | BLOCKED (Docker offline) |
| 14 | Website ↔ Mobile Sync | Shared authoritative REST APIs & PostgreSQL (no mobile DB) | BLOCKED (Docker offline) |
