# Phase 10 Readiness Inventory

## Phase 9 status

Phase 9 source changes are implemented. Root lint passed with 0 errors and 134 warnings, and final root/mobile/security suites passed. Web type-check and production build passed before latest upstream integration; post-rebase type-check needs fresh Prisma generation and the rebased tree still needs a new build. Database migrations remain unreconciled because isolated PostgreSQL could not start.

## Phase 1–9 verification record

- Final `pnpm test`: root Vitest **128 files passed, 19 skipped; 659 tests passed, 31 skipped**; mobile **44 files, 449 tests passed**.
- Final `pnpm test:security`: **7 files, 40 tests passed**.
- Mobile test suite: **44 files and 449 tests passed**.
- Focused tests after the final type fixes: **2 files and 8 tests passed**.
- Prisma schema validation passed. It reported seven existing `SetNull` referential-action warnings.
- Focused ESLint over changed files completed with **0 errors and 8 warnings**.
- Mobile TypeScript lint completed successfully.
- Full root lint completed: **25 tasks successful, 0 errors, 134 warnings**.
- Web TypeScript check completed successfully after fixing HR, library, hostel, parent-portal and Razorpay typing issues.
- Prisma client generation did not complete; the Phase 10 rerun was interrupted after more than 25 CPU minutes with no completion output.
- The web production build completed successfully with an 8 GB Node heap and in-process Webpack; 486 static pages and trace collection completed. The default and 4 GB heap attempts had previously run out of memory.
- `pnpm install --lockfile-only --frozen-lockfile --offline --ignore-scripts` passed for all 39 workspace projects.
- The in-memory `pnpm qa:browser-check` passed one Chromium check. No authenticated browser automation, full route/control sweep, WebKit verification, or physical device run was completed.
- No migration was applied. The database migration ledger was not inspected or changed; the 22 workspace migrations listed below remain pending Phase 10 reconciliation.

## Implemented Admin pages and workflows

- System overview: `/admin/system`
- System sections: `/admin/system/health`, `/servers`, `/database`, `/storage`, `/backups`, `/restore`, `/api`, `/errors`, `/jobs`, `/security`, `/logins`, `/sessions`, `/audit`, `/features`, `/schools`, `/integrations`, `/maintenance`, `/alerts`, `/data`, `/qa`, and `/releases`
- Versioned master settings: `/admin/settings/master`
- Existing connected Admin workflows: `/admin/maintenance`, `/admin/readiness`, `/admin/qa`, `/admin/automation/workers`, `/admin/automation/monitoring`, `/admin/activity`, `/admin/schools`, `/admin/settings/login-activity`, `/admin/settings`, and `/admin/mobile-apps/releases`
- Platform release records can be created as unverified drafts. They do not deploy or change production.
- Backup schedules can be saved as drafts. They cannot be enabled until a scheduler heartbeat is implemented and available.
- Restore plans require a `VERIFIED` application backup record. The web workflow does not execute a restore.
- Backup schedule drafts record source, destination reference, custom expression, retention, compression, protected storage and failure notification policy. Activation stays blocked until a scheduler heartbeat exists.
- The error center lists sanitized incidents already present in the platform error table, filters by severity/status, and audits Admin triage updates. New error collection still needs a backend collector.
- Feature actions use existing subscription-aware school control services and audit events.
- Personal Admin preferences now store default reporting period, dashboard section selection, and pinned navigation choices.

## Implemented Sales Partner pages

- Partner workspace routes under `/partner`: dashboard, leads, deals, applications, account/profile, installation/PWA, application status, performance and verification.
- Sales Partner remains outside the Admin System & Settings navigation and has no company settings, backup or infrastructure route grants.

## New Phase 9 API routes

- `GET /api/v1/platform/system`
- `GET/PATCH /api/v1/platform/system/errors`
- `GET/PATCH /api/v1/platform/system/settings`
- `GET/POST /api/v1/platform/system/backups`
- `GET/POST /api/v1/platform/system/restore`
- `GET /api/v1/platform/system/integrations`
- `GET/PATCH /api/v1/platform/system/alerts`
- `GET/POST /api/v1/platform/system/releases`

All routes require an authorized platform actor and relevant platform permission. New platform control tables are protected by the database Admin context. Settings reject unsupported fields and credential-like values; version history is append-only.

## Existing integrations reused

- PostgreSQL through the existing Prisma connection pool and read-only aggregate queries.
- Redis PING and the existing BullMQ worker queues.
- Logical storage usage from `FileAsset` metadata and subscription plan storage limits.
- Existing authentication, MFA, current-session controls, role authorization, company profile/preferences, maintenance and announcements.
- Existing operational alerts, service incident history, audit activity, school feature entitlements, school configuration, QA center, readiness checks and application release screens.
- Existing encrypted backup and isolated restore scripts under `infrastructure/scripts`.

## Pending database migrations

These migrations were left unapplied. The database ledger was not inspected or changed, so Phase 10 must compare this workspace list with the target database before applying anything.

1. `20270504000100_company_admin_foundation`
2. `20270505000100_company_school_control_center`
3. `20270506000100_billing_refund_settlement`
4. `20270507000100_sales_partner_attribution`
5. `20270508000100_billing_gateway_reconciliation`
6. `20270508000200_sales_partner_commission_foundation`
7. `20270508000300_billing_payment_links`
8. `20270509000100_sales_partner_workspace_foundation`
9. `20270509000200_sales_partner_application_review`
10. `20270509000300_sales_partner_quick_lead_entry`
11. `20270509000400_sales_partner_identity_referrals`
12. `20270509000500_sales_partner_support`
13. `20270509000600_sales_partner_school_referrals`
14. `20270509000700_sales_partner_announcements`
15. `20270509000800_sales_partner_targets`
16. `20270510000100_sales_partner_financial_ledger`
17. `20270511000000_support_critical_priority`
18. `20270511000100_support_center_defaults`
19. `20270511000200_partner_support_categories`
20. `20270511000300_support_background_jobs`
21. `20270512000000_company_finance_foundation`
22. `20270513000000_platform_system_control_center`

The Phase 9 migration adds versioned platform settings, backup schedule/record metadata, restore request plans, API metric/error tables, alert rules and platform release records. It adds Admin-only RLS policies and constraints that prevent a backup or restore request from being marked verified without required evidence.

## Required environment variable names

- Core: `DATABASE_URL`, `REDIS_URL`, `STORAGE_ROOT`, `NODE_ENV`
- Backup runner: `BACKUP_ROOT`, `BACKUP_DATABASE_URL`, `BACKUP_AGE_RECIPIENT`
- Isolated restore tooling: `BACKUP_AGE_IDENTITY` and the existing restore compose configuration
- Existing gateway/runtime controls: `BILLING_GATEWAY_ENABLED`, `BILLING_MODE`, `FINANCE_GATEWAY_ENABLED`, `FINANCE_GATEWAY_MODE`, `COMMUNICATION_LIVE_DELIVERY_ENABLED`, `DOMAIN_PROVISIONING_ENABLED`
- Existing authentication readiness: `AUTH_SECRET`, `AUTH_SESSION_SECRET`, `EXAM_QR_SIGNING_SECRET`

No environment values are recorded here.

## Required external services and dependencies

- PostgreSQL with the existing platform Admin RLS context and `arclivo_migrator` permissions.
- Redis and a live BullMQ worker for job heartbeat and future backup scheduling.
- Persistent storage mounted to the authorized worker/backup runtime.
- Backup host binaries used by existing scripts: `pg_dump`, `age`, `tar`, and `sha256sum`.
- Disposable isolated restore environment through the existing restore compose configuration; production restoration is not exposed in the Admin workflow.
- Optional authorized host metrics provider for CPU, RAM, disk and network capacity.
- API request metrics collector and sanitized server error collector. Tables, aggregated API counts and Admin incident triage exist, but new telemetry collection is not wired in this phase.
- Configured payment, communication, domain and certificate providers for verified integration health and operations.

## Unverified or incomplete workflows

- Migration order, SQL permissions, Prisma schema/client compatibility, RLS behavior and deployment database state require Phase 10 review.
- Automatic backup schedule activation is blocked until a worker scheduler reports heartbeat; schedule drafts do not run backups.
- Existing backup manifests are read-only. Their checksum contents are not re-verified by the web app, and manifest-backed backups are not yet imported into restore request records.
- Restore requests are isolated plans only. No execution, school-scope restore, tenant relationship validation or post-restore verification UI is available.
- API metrics and application errors have schemas and read paths but no collector writer; their status remains unavailable when no records exist.
- Alert rule threshold/cooldown changes are audited, but rules stay disabled until metric evaluation and notification delivery are connected.
- Host CPU/RAM/disk/network, Redis queue depth, and worker heartbeat remain unavailable without authorized collectors.
- Master setting values are versioned and validated, but every setting has not yet been consumed by its downstream business workflow. Existing company profile, billing, maintenance, communications, authentication and school feature records remain their current authoritative sources.
- Admin login/session pages manage the current Admin account. Cross-account device/session revocation and account-wide security event workflows need Phase 10 review.
- Global search, data export/import, QA execution records, feature precedence, session revocation, and existing Phase 1–8 workflows need cross-phase regression verification.

## Prepared Phase 10 verification scenarios

1. Admin can access authorized system settings.
2. Sales Partner cannot access company-wide settings.
3. School administrators see only their school data.
4. Missing metrics display unavailable status.
5. Stale monitoring data is identified correctly.
6. Failed backup is never marked verified.
7. Restore verification requires actual recovery evidence.
8. School-specific recovery preserves other schools.
9. Disabled features are enforced by backend services.
10. Subscription entitlements apply correctly.
11. Approved feature overrides respect expiry dates.
12. Disabling a feature preserves its existing data.
13. Maintenance mode respects selected schools.
14. Admin recovery access remains available.
15. Financial processing remains consistent during maintenance.
16. Background job retries cannot duplicate financial transactions.
17. Expired configuration exceptions stop applying.
18. Settings changes preserve version history.
19. Audit records exclude credential values.
20. Revoked sessions lose authorized access.
21. Storage allowances are enforced.
22. Import previews do not modify real records.
23. Unauthorized exports are rejected.
24. Invalid configuration changes are not saved.
25. Failed integrations display accurate status.
26. Historical QA results preserve source version.
27. Unverified releases remain unverified.
28. Alert cooldowns prevent notification flooding.
29. Global search respects authorization boundaries.
30. Previous business modules continue functioning with the new settings architecture.

Final root, mobile and security suites passed; root lint completed with 0 errors and 134 warnings; web type-check and production build passed. Phase 10 still needs migration-ledger reconciliation and database-backed QA, successful Prisma generation, and device/browser release checks.

The safe QA setup command was also attempted. It was blocked because the local Docker Desktop Linux engine is unavailable, so the isolated PostgreSQL/Redis services did not start. A separate in-memory Playwright/Chromium check passed. Static QA discovery found 1,767 page/API routes, 28 supported role identifiers, 260 test files, and 1,792 feature records. Database migration, fictional fixture seeding, authenticated browser workflows, and backup/restore evidence remain blocked until the isolated services and QA fixture loader are available. Expo produced an 8.8 MB Android Hermes bundle, not an APK. Three school Expo configurations resolved to distinct package IDs, while per-school APK builds and PWA/WebKit installation checks remain unverified.
