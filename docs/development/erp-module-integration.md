# Developer Guide: Integrating Phases 17–29 ERP Modules

Future ERP phases (Student Lifecycle, Staff HR, Classes & Timetable, Attendance, Fees & Accounting, Homework, Exams, Library/Transport/Hostel/Inventory, and Portals) plug directly into Phase 16 registries without rewriting `SchoolPortalLayout` or the dashboard engine.

## Step 1: Activate Permissions & Feature Entitlements
1. Update the corresponding entries in `packages/permissions/src/registry/permission-registry.ts` from `status: "PLANNED"` to `"IMPLEMENTED"`.
2. Ensure default role templates in `packages/permissions/src/registry/role-registry.ts` include the appropriate scopes (`SCHOOL`, `BRANCH`, `CLASS`, `SUBJECT`, `OWN`, `LINKED`) and bump `authorization_versions` in the phase's SQL migration.

## Step 2: Enable Route & Module in `erpModuleRegistry`
1. In `apps/web/src/features/navigation/erp-module-registry.ts`, locate the pre-registered module entry (e.g., `students.directory` at `/portal/students`) and change `implementationStatus` from `"PLANNED"` to `"AVAILABLE"`.
2. Create the real App Router page at the matching route (e.g., `apps/web/src/app/(portal)/portal/students/page.tsx`). Next.js resolves static sibling folders before `(portal)/portal/[module]/page.tsx`.
3. Every route MUST independently verify authentication and RBAC permissions on the server inside `withTenantTransaction`.

## Step 3: Implement Registered Widgets in `dashboard.service.ts`
1. Flip the corresponding widget in `apps/web/src/features/dashboard-widgets/widget-registry.ts` (e.g., `students.active_total`) from `implementationStatus: "PLANNED"` to `"AVAILABLE"`.
2. Add its PostgreSQL data provider branch inside `computeWidgetMetric` (`apps/web/src/server/dashboard/dashboard.service.ts`), applying `resolveBranchScopeSqlCondition` and `dateRange` filters when `supportsDateFilter === true`.
3. Add a custom chart/list card case in `DashboardWidgetRenderer` (`DashboardWidgetRegistry.tsx`) if needed; KPI metrics work automatically via `ErpMetricCard`.

## Step 4: Wire Search, Calendar, Tasks, Quick Actions & Notifications
- **Quick Actions**: flip `implementationStatus: "AVAILABLE"` in `quick-actions.ts`.
- **Global Search**: activate the matching entry in `globalSearchProviderRegistry` and append a branch-scoped PostgreSQL query inside `executeGlobalErpSearch`.
- **Pending Tasks, Calendar & Notifications**: append authoritative queries in `getSchoolPendingTasks`, `getSchoolCalendarFeed`, and `buildDerivedNotificationSeeds` / `school-erp.service.ts`.
