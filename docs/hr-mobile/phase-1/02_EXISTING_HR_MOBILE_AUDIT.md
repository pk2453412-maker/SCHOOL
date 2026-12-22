# 01 — Existing HR Mobile Audit & Root Cause

## Root Cause Found
Prior to HR Phase 1:
- `apps/mobile/src/features/workspace/role-routes.ts` had **no `isHrBootstrap()`** helper and **no `/(hr)` route group**.
- `HR_MANAGER` in `apps/mobile/src/permissions/role-capabilities.ts` pointed to **`authorizedDashboard: "/(admin)"`** instead of a dedicated HR workspace.
- HR staff assigned the `EMPLOYEE` workspace family fell through to generic **`/(employee)`** instead of HR operations.

## Existing Reusable Screens Preserved
- `apps/mobile/app/(leadership)/hr.tsx` — Workforce reports
- `apps/mobile/app/(leadership)/hr-onboarding.tsx` — Onboarding checklist w/ task toggle
- `apps/mobile/app/(leadership)/hr-recruitment.tsx` — Recruitment pipeline & stage transitions
- `apps/mobile/app/(leadership)/payroll.tsx` — Payroll periods, runs, review/approve, payslips
- `apps/mobile/app/(leadership)/employees/[id].tsx` — Employee profile, compensation, ID cards & certificates
- `apps/mobile/app/(leadership)/notices/index.tsx` — Staff notices
- `apps/mobile/app/(employee)/*` — Personal Employee Services (kept strictly separated!)

## Fix Applied
- Added `isHrBootstrap()` in `role-routes.ts`, routing pure HR profiles (both `ADMIN` and `EMPLOYEE` families) directly to **`/(hr)`**, while preserving `/(admin)`, `/(principal)`, `/(accountant)`, and `/(librarian)`.
- Added `"HR"` group to `ProtectedRouteGroup` in `route-policy.ts` and `WorkspaceRouteGuard` in `guards.ts`.
- Registered `<Stack.Screen name="(hr)" />` in `apps/mobile/app/_layout.tsx`.
- Updated `HR_MANAGER` capability matrix in `role-capabilities.ts`.
