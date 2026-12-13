# School Dashboard & ERP Portal Testing Guide

## Test Suites Overview
- **Registry, RBAC & Module Availability**: `tests/phase16/phase16-registry-and-rbac.test.ts` — verifies 13 navigation groups, blocked `PLANNED` modules regardless of plan features, suspended school gating, explicit denies, and preset mappings across 25 roles + `CUSTOM_ROLE`.
- **Widgets, Date Filters, Search Rate Limit & Cache Isolation**: `tests/phase16/phase16-widgets-and-metrics.test.ts` — verifies 21 `AVAILABLE` + 18 `PLANNED` widgets, tamper-proof preference sanitization, timezone date boundaries (and 366-day custom bound), sliding-window search throttling, and multi-tenant `dashboardCacheKey` / `invalidateSchoolDashboardCache`.
- **Notifications Validation & Deduplication**: `packages/notifications/src/index.test.ts` — verifies category taxonomy, internal relative URL sanitization (`javascript:` / `//evil.com` blocked), and deterministic `dedupeKey` seeds.
- **Server Auth & Privacy Flows**: `tests/phase16/phase16-server-flows.test.ts` — verifies sensitive search blocking, restricted invoice/user adapter exclusion, historical session rejection without permission, and rejection of favoriting planned modules.
- **UI, Accessibility & Multi-School E2E Playground**: `tests/phase16/phase16-portal-ui.test.tsx` — renders `DevSchoolDashboardPlayground`, switches across Sunrise Public School, Green Valley Academy, and National Demo School, tests role presets, widget customizer modal, historical locked session indicators, sidebar search filtering, `GlobalSearchDialog`, `NotificationCenter`, and `SchoolCalendar` inside jsdom.
- **PostgreSQL RLS Integration Suite**: `packages/database/src/portal-dashboard-isolation.test.ts` — tests RLS isolation on `dashboard_preferences`, `user_workspace_preferences`, `user_favorite_navigation`, and `school_notifications` under restricted runtime credentials when `TENANT_TEST_DATABASE_URL` is configured.

## Running Commands (Windows Offline Environment)
- Phase 16 unit, UI & security suite:
  ```powershell
  $env:NODE_PATH = (Resolve-Path packages/website-builder/node_modules).Path
  .\packages\website-builder\node_modules\.bin\vitest.cmd run --config .\packages\website-builder\vitest.phase16.config.ts
  ```
- Cache, storage & DB RLS suite (DB tests auto-skip unless `TENANT_TEST_DATABASE_URL` is set):
  ```powershell
  $env:NODE_PATH = (Resolve-Path packages/website-builder/node_modules).Path
  .\packages\website-builder\node_modules\.bin\vitest.cmd run --config .\vitest.database.config.ts packages/cache/src/index.test.ts packages/storage/src/index.test.ts packages/database/src/portal-dashboard-isolation.test.ts
  ```
- Live PostgreSQL test execution requires running `20261218000100_school_erp_portal_and_dashboard` migration against a provisioned PostgreSQL instance with `TENANT_TEST_DATABASE_URL` configured.
