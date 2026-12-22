# 08 — Automated Regression Report (Phase 04)

Executed on **2026-12-22** across the combined Phase 01–04 mobile codebase.

```text
typecheck: pnpm --filter @arclivo/mobile typecheck              → PASS (EXIT=0)
eslint:    pnpm --filter @arclivo/mobile exec eslint <Phase 04> → PASS (EXIT=0, 0 errors, 0 warnings)
vitest:    pnpm --filter @arclivo/mobile test                   → PASS (33/33 files, 164/164 tests, 8.54s)
```

## Phase 04 Test Coverage (`tests/phase04-school-admin.test.tsx`, 4 tests)
1. Searchable `AdminManageScreen` organizes all 5 groups (`Academics`, `Finance`, `Operations`, `Communication`, `Digital Management`) and filters dynamically.
2. `AdminMoreScreen` exposes `School Settings`, `App Branding & Release`, `Users & Roles`, `Subscription & Billing`, and `Activity Logs`, hiding `Users & Roles` and denying `SchoolUsersDirectoryScreen` when `users.view` is absent.
3. Live backend contract rendering verified for `Settings`, `Users`, `Branding`, `Subscription`, `Activity Logs`, and `Website` (including switching to `Media` tab).
4. `FinanceDashboardScreen` formats minor-unit strings with Hermes-safe `formatMinorMoney()` (stubbing `Intl.NumberFormat.format` to throw on `bigint` — prevents the Android Hermes crash).

## Prior Workspace Regression
All 32 prior test files passed without regressions (`Phase 01 12-role`, `Phase 02 School Owner`, `Phase 03 School Admin`, `Student`, `Parent`, `Teacher`, `Accountant`, `HR`, `Librarian`, white-label startup, security isolation, design-system a11y).
