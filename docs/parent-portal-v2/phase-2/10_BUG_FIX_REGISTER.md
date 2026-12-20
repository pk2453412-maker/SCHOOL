# Phase 2 — Bug Fix Register

| ID | File | Issue | Fix | Verification |
|---|---|---|---|---|
| PP-01 | `apps/web/src/features/dashboard-widgets/dashboard-presets.ts` | `PARENT` preset showed `"Parent / Guardian Portal Preview"` and `school.profile_overview` | Replaced with `"Parent Family Workspace"` pointing to `/portal/parent` and removed `school.profile_overview` | `ParentPortalV2.test.ts` PASS |
| PP-02 | `apps/web/src/app/(portal)/portal/page.tsx` | Parent-only users landed on admin `SchoolDashboardWorkspace` | Added `isParentOnlyActor()` redirect to `/portal/parent` (preserving `isStudentOnlyActor()`) | TypeScript + ESLint PASS |
| PP-03 | `apps/web/src/app/(portal)/layout.tsx`, `(self-service)/layout.tsx`, `SelfServiceRouteShell.tsx` | Parent routes used generic `SelfServicePortalShell` | Routed parent routes and parent-only account pages into dedicated `ParentPortalShell` | TypeScript + ESLint PASS |
| PP-04 | `apps/web/src/features/parent-portal/views/ParentDashboardView.tsx` | ESLint `react-hooks/purity` error (`Date.now()` inside `useMemo`) | Switched to school-timezone ISO date string comparison with pure `useState` fallback | ESLint 0 errors |
| PP-05 | `apps/web/src/features/parent-portal/views/ParentTimetableView.tsx` | ESLint `react-hooks/exhaustive-deps` warning on `weekDays` | Wrapped `weekDays` initialization in `useMemo` | ESLint 0 errors, 0 warnings |
| PP-06 | `apps/web/src/server/workspace/parent-navigation.service.ts` | `Promise.all()` executed concurrent queries inside a single Prisma interactive transaction (`pg` deprecation warning + timeout risk) | Changed to sequential awaited queries inside `withTenantTransaction` | ESLint 0 errors |
| PP-07 | `apps/web/src/app/(self-service)/layout.tsx` | Executed both `resolveStudentShellContext()` and `resolveParentShellContext()` unconditionally on every self-service render | Skipped cross-role query when actor is student-only or parent-only | ESLint 0 errors |
