# Cross-Role Regression Verification

## Shared Files Touched (Minimal & Scoped)
1. `apps/web/src/styles/globals.css`: Added import for `student-portal.css` (all rules scoped strictly to `.student-theme`).
2. `apps/web/src/features/navigation/erp-module-registry.ts`: Changed `workspace.setup`, `settings.school`, and `settings.branding` from `school.view` / `ANY` to `settings.view`. Verified `SCHOOL_OWNER`, `SCHOOL_ADMIN`, `BRANCH_ADMIN`, and `PRINCIPAL` all retain `settings.view` in `packages/permissions/src/registry/role-registry.ts`.
3. `apps/web/src/features/dashboard-widgets/dashboard-presets.ts`: Updated `STUDENT` preset label from `"Student Portal Preview"` to `"Student Learning Workspace"` only. No other role preset modified.
4. `apps/web/src/app/(portal)/portal/page.tsx`: Redirects only `isStudentOnlyActor()` users to `/portal/student`. All admin/principal/teacher/staff roles execute the unchanged `SchoolDashboardWorkspace`.
5. `apps/web/src/app/(portal)/layout.tsx`: Wraps only `isStudentOnlyActor()` users in `StudentPortalShell`; all other roles use unchanged `SchoolPortalLayout`.
6. `apps/web/src/app/(self-service)/layout.tsx` & `SelfServiceRouteShell.tsx`: Renders `StudentPortalShell` only for `/portal/student/*` or student-only users on `/portal/account/*`; Parent, Teacher, and Employee portals remain on unchanged `SelfServicePortalShell`.

## Automated Tests Executed
- `pnpm vitest run apps/web/src/features/self-service/`: **17/17 test files passed (37/37 tests)** including Parent, Teacher, Employee, Service Requests, Personal Profile, and new `StudentPortalV2.test.ts` (6 tests).
- `pnpm vitest run --config vitest.security.config.ts tests/security/website-portal-v2.test.ts`: **1/1 passed (2/2 tests)**.
- `pnpm vitest run --config vitest.visual.config.ts`: **1/1 passed (10/10 tests)**.
- Live authenticated cross-role browser check (School Admin, Principal, Teacher, Parent): **Pending Docker PostgreSQL startup (`55432`/`55433`)**.
