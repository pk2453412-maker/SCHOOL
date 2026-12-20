# Phase 1 — Existing Parent Portal Audit

## Root Causes Identified
1. **Admin Preview Preset**: `apps/web/src/features/dashboard-widgets/dashboard-presets.ts` defined the `PARENT` preset as `"Parent / Guardian Portal Preview"` displaying `school.profile_overview` and `calendar.upcoming_events`.
2. **Shared Admin Redirect Target**: `/portal` (`apps/web/src/app/(portal)/portal/page.tsx`) only redirected `isStudentOnlyActor()` to `/portal/student`, leaving parent-only actors on the administrative `SchoolDashboardWorkspace` and `SchoolPortalLayout`.
3. **Generic Self-Service Shell**: Existing routes under `/portal/parent/*` rendered inside the generic top-nav `SelfServicePortalShell` instead of a dedicated family workspace sidebar/header with persistent child selection.

## Existing Routes Preserved
- `/portal/parent` (upgraded to `ParentDashboardView`)
- `/portal/parent/academics` (preserved for bookmark compatibility)
- `/portal/parent/attendance` (upgraded to `ParentAttendanceView`)
- `/portal/parent/fees` (preserved)
- `/portal/parent/payments` (preserved)
- `/portal/parent/leave` (preserved)
- `/portal/parent/documents` (preserved)
- `/portal/parent/meetings` (wrapped with `ParentPageHeader`)

## Existing Backend Capabilities Verified (27 Route Handlers)
All 27 parent endpoints under `apps/web/src/app/api/v1/school/self-service/parent/` remain reused without duplicate tables or parallel backend systems, including `profile`, `timetable`, `attendance/detail`, `academics`, `homework`, `homework/[id]`, `examinations`, `results`, `report-cards`, `report-cards/[id]/pdf`, `fees/structure`, `calendar`, `documents`, `documents/id-card/pdf`, `documents/certificates/[certId]/pdf`, `messages`, `messages/[conversationId]`, `meetings`, `meetings/[bookingId]`, `leave`, `library`, and `transport-hostel`.

## Per-Child Permission Flags
All navigation visibility and dashboard metric rendering honor the active verified `studentGuardianRelationship` flags:
- `canAccessAcademics` (`permissions.academics`)
- `canAccessAttendance` (`permissions.attendance`)
- `canAccessFees` (`permissions.fees`)
- `canAccessDocuments` (`permissions.documents`)
- `canReceiveNotifications` (`permissions.notifications`)
