# 09 — Attendance & Approval Workflows (Phase 03)

- **Student Attendance (`app/(leadership)/attendance/index.tsx`):**
  - Loads daily dashboard KPIs (`GET /api/v1/school/attendance/dashboard?date=`), class selector, and eligible student roster (`GET /api/v1/school/attendance/students`).
  - Tap row to cycle `PRESENT` → `ABSENT` → `LATE` → `EXCUSED` with `Save Draft` / `Submit` (`POST /api/v1/school/attendance/students/bulk`).
  - Invalidates `leadership-stu-register`, `leadership-att-dash`, `admin-dashboard`, and `principal-dashboard` on save.
- **Employee Attendance (`app/(leadership)/attendance/index.tsx` Employees tab):**
  - Displays `GET /api/v1/school/attendance/employees?date=` with status badges (`PRESENT`, `ABSENT`, `LATE`, `ON_LEAVE`).
- **Attendance Corrections & Leave Approvals (`app/(admin)/approvals.tsx`):**
  - Uses shared `ApprovalsWorkspaceScreen mode="ADMIN"` with `Pending` / `Completed` tabs and `All` / `Leave` / `Attendance` / `Tasks` filters.
  - Inline Approve + BottomSheet detail with mandatory remarks on Reject (`POST /api/v1/school/leave/applications/[id]/decide`, `POST /api/v1/school/attendance/corrections/[id]/decide`).
  - Admission review and unplaced student tasks route directly to their respective screens.
