# 12 — Phase 03 Mobile API Mapping

All new hooks in [admin-api.ts](file:///c:/Users/i-Windows/Documents/BOT/apps/mobile/src/features/admin/admin-api.ts) scope React Query keys by `(schoolId, branchId?, sessionId?, workspaceEpoch)`.

| Endpoint | Methods Used | Mobile Consumer |
| --- | --- | --- |
| `/api/v1/mobile/dashboards/admin` | `GET` | `(admin)/index.tsx` |
| `/api/v1/school/attendance/dashboard?date=` | `GET` | `(admin)/index.tsx`, `(leadership)/attendance` |
| `/api/v1/school/timetables/daily?date=` | `GET`, `POST` | `(admin)/index.tsx`, `timetable.tsx`, `substitutes.tsx` |
| `/api/v1/school/timetables/substitutes` | `GET` | `substitutes.tsx` |
| `/api/v1/school/activity?page=0&pageSize=8` | `GET` | `(admin)/index.tsx` (`summary`, `branchName`) |
| `/api/v1/school/hr/reports` | `GET` | `(admin)/index.tsx` (pending docs, expiring contracts) |
| `/api/v1/school/students` | `GET`, `POST` | `(admin)/people`, `students/create.tsx` |
| `/api/v1/school/students/metadata` | `POST` | `students/create.tsx` (`CHECK_DUPLICATES`) |
| `/api/v1/school/students/[id]` | `GET` | `students/[id].tsx` |
| `/api/v1/school/students/[id]/id-card` | `POST` | `students/[id].tsx` |
| `/api/v1/school/students/[id]/certificates` | `POST` | `students/[id].tsx` |
| `/api/v1/school/students/[id]/transfer` | `POST` | `students/[id].tsx` |
| `/api/v1/school/students/[id]/withdraw` | `POST` | `students/[id].tsx` |
| `/api/v1/school/students/id-cards` | `GET`, `POST` | `documents/index.tsx` (`REVOKE`) |
| `/api/v1/school/students/certificates` | `GET`, `POST` | `documents/index.tsx` (`APPROVE`, `ISSUE`) |
| `/api/v1/school/students/promotions/preview` | `POST` | `students/promotions.tsx` |
| `/api/v1/school/students/promotions/execute` | `POST` | `students/promotions.tsx` |
| `/api/v1/school/students/import?template=` | `GET` | `students/import-export.tsx` |
| `/api/v1/school/students/export` | `POST` | `students/import-export.tsx` |
| `/api/v1/school/guardians` & `/[id]` | `GET` | `(admin)/people`, `guardians/index.tsx` |
| `/api/v1/school/cms/admission-applications` & `/[id]/review` | `GET`, `POST` | `admissions/index.tsx`, `admissions/[id].tsx` |
| `/api/v1/school/admissions/[id]/convert` | `POST` | `admissions/[id].tsx` |
| `/api/v1/school/cms/admission-enquiries` | `GET`, `PATCH` | `admissions/enquiries.tsx` |
| `/api/v1/school/settings/academic-sessions` | `GET`, `POST`, `PATCH` | `academics/sessions.tsx` |
| `/api/v1/school/academics/classes` | `GET` | `academics/classes.tsx`, `promotions.tsx`, `allocations.tsx` |
| `/api/v1/school/academics/sections` | `GET` | `academics/allocations.tsx` |
| `/api/v1/school/academics/subjects` | `GET`, `POST` | `academics/subjects.tsx`, `allocations.tsx` |
| `/api/v1/school/academics/teachers` | `GET`, `POST` | `academics/allocations.tsx` |
| `/api/v1/school/calendar` & `/academics/calendar` | `GET`, `POST` | `calendar.tsx` |
| `/api/v1/school/attendance/students` & `/bulk` | `GET`, `POST` | `attendance/index.tsx` |
| `/api/v1/school/attendance/employees` | `GET` | `attendance/index.tsx` |
| `/api/v1/school/leave/applications` & `/decide` | `GET`, `POST` | `(admin)/approvals.tsx` |
| `/api/v1/school/attendance/corrections` & `/decide` | `GET`, `POST` | `(admin)/approvals.tsx` |
| `/api/v1/school/tasks` | `GET` | `(admin)/approvals.tsx` |
