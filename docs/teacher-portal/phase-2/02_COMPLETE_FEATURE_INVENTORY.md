# 02 — Complete Feature Inventory (Phase 2)

All 28 mobile Teacher screens (`apps/mobile/app/(teacher)/`), 18 dedicated Teacher web routes (`(portal)/portal/teacher/*`), and 13 reused LMS/Employee/Account/Support routes are mapped with API & status in [`../04_MOBILE_WEB_FEATURE_PARITY.md`](../04_MOBILE_WEB_FEATURE_PARITY.md).

## Phase 2 Additions Completed
- **Class Teacher Student Leave Decision Workflow**: Wired `Approve` and `Reject` actions in `TeacherClassTeacherView.tsx` to existing `PATCH /api/v1/school/self-service/teacher/class-teacher` (`decideLeaveApplication`).
- **Desktop Marks Entry Keyboard Navigation**: Added `Enter` / `ArrowDown` / `ArrowUp` focus traversal across marks inputs in `TeacherMarksPanel.tsx`.
- **Mobile 320px KPI Readability**: Changed `TeacherMetric` labels from `truncate` to `line-clamp-2 leading-tight`.
- **P0 RBAC Hardening**: Fixed `getMobileAdminDashboard`, `getMobilePrincipalDashboard`, and `getMobileParentDashboard` in `mobile-dashboards.service.ts`.
- **P1 Employee Documents Bug Fix**: Fixed invalid column `f."status" = 'READY'::"FileStatus"` → `f."lifecycle_status" = 'ACTIVE'::"FileLifecycleStatus"` in `employee-self-service-documents.service.ts`.
- **P1 Asset Assignments Runtime Grant**: Added `packages/database/prisma/migrations/20270430000100_asset_assignments_runtime_grant/migration.sql` and applied strictly to isolated `arclivo_qa`.
- **P1 PTM Permission Seed Alignment (`arclivo_qa`)**: Aligned `school.parent_teacher_meetings.{view,manage}` grants (`role-registry.ts`) and status (`IMPLEMENTED`) on isolated `arclivo_qa`.
