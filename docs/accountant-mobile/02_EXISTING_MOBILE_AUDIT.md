# 02 — Existing Mobile Audit (Accountant)

## Root Cause Found
Prior to Phase 1:
- `apps/mobile/app/(accountant)/` **did not exist**.
- `apps/mobile/src/features/workspace/role-routes.ts` lumped `ACCOUNTANT` inside `isExecutiveOrDeptAdmin`, routing Accountant users into the generic `/(admin)` workspace.
- `apps/mobile/src/permissions/role-capabilities.ts` listed `authorizedDashboard: "/(admin)"` with generic modules (`overview`, `people`, `reports`, `notifications`).

## Existing Assets Reused
- `apps/mobile/app/(leadership)/finance/collect.tsx` (full fee collection flow with idempotency key & confirmation)
- `apps/mobile/app/(leadership)/finance/ledger/[studentId].tsx` (student financial profile)
- `apps/mobile/app/(leadership)/payroll.tsx` (payroll run review/approval/payslip generation)
- Shared design system (`@/design-system`), localization (`@/localization/i18n`), secure logout (`performSecureLogout`), and white-label school branding (`getMobilePublicEnvironment().brandedApp`).
