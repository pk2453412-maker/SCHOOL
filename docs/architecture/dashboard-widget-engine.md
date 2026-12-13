# Dashboard Widget Engine

## Registry Structure
Every widget definition in `apps/web/src/features/dashboard-widgets/widget-registry.ts` specifies:
- `key`, `title`, `description`, `category`, `kind` (`metric | chart | list | status | checklist`)
- `requiredPermissions`, `permissionMode` (`ANY | ALL`), optional `requiredScope` (`SCHOOL | BRANCH`), optional `featureKey`
- `implementationStatus` (`AVAILABLE | PLANNED`), `supportedScope`, `supportsDateFilter`, `dataProviderId`, `refreshPolicySeconds`
- `defaultSize` (`sm | md | lg | full`), `supportedSizes`, loading/empty/error labels

## Active Phase 16 Widgets (21 Available)
Implemented against real PostgreSQL queries in `apps/web/src/server/dashboard/dashboard.service.ts`:
- **School & Governance**: `school.profile_overview`, `school.branch_count`, `school.academic_session_status`, `school.user_memberships`, `setup.school_checklist`, `activity.recent_school_activity`
- **Admissions Intake**: `admissions.enquiry_count`, `admissions.application_count`, `admissions.application_status_breakdown` (Donut), `admissions.applications_over_time` (Area), `admissions.enquiries_by_branch` (Bar)
- **Website & CMS**: `website.status_overview`, `website.page_count`, `website.cms_content_status` (Donut), `website.recent_cms_activity`, `website.pending_content_approvals`, `website.traffic_summary` (Area — `UNAVAILABLE` unless analytics enabled or daily rows exist)
- **Calendar, Billing & Support**: `calendar.upcoming_events`, `subscription.plan_overview`, `subscription.storage_usage` (Progress + Bar), `support.open_tickets`

## Registered Planned Widgets (18 Future Phase Placeholders)
`students.active_total`, `admissions.enrolled_new`, `attendance.student_today`, `attendance.monthly_trend`, `hr.teacher_count`, `hr.staff_attendance`, `finance.fee_collection_today`, `finance.monthly_collection`, `finance.outstanding_dues`, `finance.expenses_summary`, `exams.upcoming_schedules`, `exams.performance_overview`, `academics.homework_status`, `operations.library_circulation`, `operations.transport_usage`, `operations.hostel_occupancy`, `operations.inventory_alerts`, and `hr.payroll_status`.

Planned widgets always resolve to `MetricUnavailableState` (`status: "UNAVAILABLE"`) rather than simulated stats or misleading zeroes.
