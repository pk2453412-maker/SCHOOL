# 03 — Backend Integration & Database Workflow Report

- All Teacher web portal screens communicate exclusively with the authoritative ERP backend (`arclivo_qa` in QA; PostgreSQL via Prisma & tenant RLS transactions).
- **Zero duplicate mobile/web databases** and **zero mock/fake operational services**.
- Verified APIs:
  - `GET /api/v1/mobile/dashboards/teacher` (shared identically between Web cookies & Android bearer token)
  - `/api/v1/school/self-service/teacher/{classes,schedule,attendance/history,students,tasks,class-teacher,lesson-plans,marks/examinations,analytics,announcements,messages,meetings}`
  - `/api/v1/school/lms/{classrooms,assignments,submissions}`
  - `/api/v1/school/self-service/employee/{profile,attendance,leave,payslips,documents,assets}`
- **Database Integrity Finding Fixed**:
  - `packages/database/prisma/migrations/20270430000100_asset_assignments_runtime_grant/migration.sql` grants `SELECT, INSERT, UPDATE` on `asset_assignments` to `arclivo_app` (matching existing repo convention). No production database touched.
  - `employee_documents` SQL query updated from nonexistent `f.status` to `f.lifecycle_status = 'ACTIVE'::"FileLifecycleStatus"`.
