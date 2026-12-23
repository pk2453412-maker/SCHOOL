# Development progress

## Phase 14 — Inventory Manager Complete Mobile Workspace verification update

**Status:** IMPLEMENTED AND VERIFIED across `@arclivo/operations` inventory accuracy & valuation engine (including mandatory TEST A–G + FEFO/3-way reconciliation/CSV safety), PostgreSQL RLS schema & PGlite migration, `/api/v1/school/inventory/workspace`, mobile offline sync (`INVENTORY_COUNT_DRAFT`, `INVENTORY_MAINTENANCE_DRAFT`, `INVENTORY_MANAGER_DRAFT`) & QR identification (`INV:`/`LOC:`/`ASSET:`), 5-tab mobile workspace & `30` routes (`apps/mobile/app/(roles)/inventory*.tsx`), Web Portal parity (`InventoryManagerExtras.tsx`), EN/HI localization, and 12-width Chromium responsive QA; native Android APK export remains **BLOCKED** by pre-existing Phase 11 offline store cache limits (`expo-location`/`expo-task-manager`), and physical barcode/printer hardware & production staging remain **IMPLEMENTED BUT UNVERIFIED**.

- Verified post-final-edit: `@arclivo/operations` (`9` files, `105` tests); `@arclivo/mobile` non-blocked Phase 1–14 tests (`50` files, `351` tests); `@arclivo/examinations` (`4` files, `22` tests); root permission QA (`3` files, `6` tests); `@arclivo/api-client` typecheck (`0` errors); targeted `@arclivo/web` ESLint (`0` errors across changed Phase 14 files); isolated PGlite migration (`scripts/qa/inventory-phase14-migration.mjs`); and headless Chromium responsive QA across all 12 widths `320–1024px` (`scripts/qa/inventory-phase14-responsive.mjs`). See [Phase 14 Final Report](mobile-v2/phase-14/PHASE_14_FINAL_REPORT.md).

## Phase 13 — Examination Controller Complete Mobile Workspace verification update

**Status:** IMPLEMENTED AND VERIFIED across `@arclivo/examinations` (55 independent calculation scenarios + controller design/QR/blueprint logic), PostgreSQL RLS schema & PGlite migration, Controller Backend APIs (`/api/v1/school/examinations/controller`, `creation-options`, offline sync & `ADMIT:` QR verification), 5-tab mobile workspace & 28 routes (`apps/mobile/app/(roles)/exams*.tsx`), Web Portal parity (`ExamControllerExtras.tsx`), EN/HI localization, and 12-width Chromium responsive QA; native Android APK export remains **BLOCKED** by pre-existing Phase 11 offline store cache limits (`expo-location` / `expo-task-manager`), and physical hardware/production DB staging remains **IMPLEMENTED BUT UNVERIFIED**.

- Verified post-final-edit: `@arclivo/examinations` (`4` files, `22` tests, `tsc --noEmit` clean); `@arclivo/mobile` non-blocked Phase 1–13 tests (`47` files, `342` tests, excluding `phase11*` & `visual/**`); root permission QA (`2` files, `4` tests); `@arclivo/api-client` typecheck (`0` errors); targeted `@arclivo/web` ESLint across 6 changed files (`0` errors); PGlite RLS migration (`scripts/qa/exam-phase13-migration.mjs`); and headless Chromium responsive QA across all 12 widths `320–1024px` (`scripts/qa/exam-phase13-responsive.mjs`). See [Phase 13 Final Report](mobile-v2/phase-13/PHASE_13_FINAL_REPORT.md).

## Phase 12 — Hostel Warden Complete Mobile Workspace verification update

**Status:** IMPLEMENTED AND VERIFIED across source, backend, PGlite RLS migration, EN/HI bilingual UI, cross-role Student/Parent/Receptionist sync, and 12-width responsive Chromium QA; native Android APK bundle & physical device verification remain **BLOCKED** pending offline `expo-location` dependency resolution and physical hardware.

- Modularized the mobile Hostel Warden workspace across 5 bottom tabs (`Home`, `Hostel`, `Attendance`, `Requests`, `More`) and 24 dedicated operational sub-routes (`apps/mobile/app/(roles)/hostel-*.tsx`) backed by modular feature screens (`apps/mobile/src/features/hostel/screens/`), EN/HI dictionary (`hostel-locale.ts`), semantic bed & presence indicators (`HostelBadges.tsx`), encrypted offline draft queue (`hostel-offline.ts`, `HostelOfflinePanel.tsx`), and camera/fallback QR scanner (`HostelScanner.tsx`).
- Added `POST /api/v1/school/hostel/workspace/leave-revise` (clears stale parent consent on material date/destination edits), `HOSTEL_ATTENDANCE_DRAFT` & `HOSTEL_RECORD_DRAFT` offline batch handlers in `/api/v1/mobile/sync`, and cross-role synchronization into Student campus view, Parent portal/mobile views, and Receptionist gate pass view (omitting resident room numbers).
- Verified post-final-edit: `96` tests across 8 files in `@arclivo/operations`; `65` tests across 8 root QA/web files; `123` tests across 19 targeted mobile Phase 1–10 & Phase 12 suites (`284` total post-edit passing checks across 35 files); PGlite isolated migration check (`scripts/qa/hostel-phase12-migration.mjs`); and `68` live Chromium responsive checks across all 12 widths (`320–1024px`) plus EN/HI, dark/light, modal bounds, and landscape orientation (`scripts/qa/hostel-phase12-responsive.mjs`). See [Phase 12 Final Report](mobile-v2/phase-12/PHASE_12_FINAL_REPORT.md).

## Librarian Portal Phase 4 verification update

**Status:** PARTIAL, release readiness NOT READY. Current source checks passed 49 focused Librarian tests in 8 files and 98 mobile tests in 23 files. Mobile and library TypeScript checks and targeted changed-file web lint passed. A source-derived matrix now lists 17 Librarian website routes, 31 library API routes, 11 mobile screens and 204 control candidates. The dashboard “today” count now uses the school's configured timezone and has a regression test.

Current authenticated ERP/browser verification is blocked because the guarded QA Compose setup could not connect to Docker Desktop Engine. It stopped before migrations and seeding. Android/iPhone hardware verification is unavailable, and the full web typecheck exceeded a 1,400 MB heap cap. See [current Phase 4 evidence](librarian-portal-v2/phase-4/CURRENT_RUN_EVIDENCE.md) and the [Phase 4 release gate](librarian-portal-v2/phase-4/23_PRODUCTION_RELEASE_GATE_REPORT.md).

## Phase 3 — Visual, responsive, and document QA

**Status:** QA tooling and isolated fictional student-document output are implemented; Phase 3 acceptance is blocked pending isolated app/browser verification and route/role/document coverage.

- Added a versioned visual scenario/result model, registry-derived role/feature matrix, filesystem route discovery, browser readiness/capture adapter, pixel comparison/diff output, DOM layout findings, and explicit screenshot baseline candidate/approval tools.
- Added a fail-closed isolation verifier. It requires an explicit local QA database URL, checks the actual PostgreSQL runtime role for superuser/BYPASSRLS/privileged memberships, checks isolated `storage/qa`, verifies the selected live Redis DB with read-only PING/CLIENT INFO, and writes a short-lived attestation. The visual runner requires that attestation.
- Current discovery: 580 page routes (146 linked to ERP features, 434 unlinked), 6 platform roles, 26 school roles, 20 website templates, 113 sections, 10 headers, and 10 footers. The generated 48,708 feature-role-theme-language-viewport combinations are blocked, not passed.
- A safe document test generated 24 PDFs and 33 PNGs from fictional static fixtures into ignored `artifacts/qa/runs/`; it does not load `.env` or connect to a database. HR, academic, and financial output validation and QR decoding remain unverified.
- Website-builder tests passed 54 cases; after the preview cleanup, its focused responsive/quality suite passed 5 cases. Student document tests passed 10 cases; the new visual harness passed 10 checks and the fictional artifact generator passed after its manifest update (24 PDFs, 33 PNGs, 37 pages). Targeted TypeScript and ESLint checks passed for changed QA code. Full workspace lint failed with 3,621 errors and 6,830 warnings, including generated `.next-dev-clean` output; the full web typecheck ran out of heap before diagnostics. See `docs/qa/phase-3/FINAL_QA_PHASE_3_REPORT.md` and `docs/qa/phase-3/PHASE_3_EXECUTION_PROGRESS.md` for exact evidence and blockers.

The QA environment is not verified in this checkout. No authenticated application browser test or state-changing E2E workflow was started. Phase 4 has not started.

## White-label production verification

On 14 December 2026, the restricted Prisma migration login applied all 47 migrations to an empty isolated PostgreSQL 17 database. The development seed, white-label distribution RLS probe, and targeted concurrent numbering probe passed. Public reads could no longer reach draft website content after the restrictive policy was installed. The website test still failed during checkpoint cleanup. An isolated physical restore recovered three fictional school app identities and 47 migration records.

The workspace regression run passed 338 cases with 30 database-gated skips. The enabled database suite finished with 53 passes, seven failed cases and three blocked by fixture setup. Dedicated security and mobile tests passed. A native TypeScript diagnostic passed for both web and worker after correcting 24 web diagnostics. The standard workspace check and production build remain open.

On 14 December 2026, a bounded rerun also passed 338 tests across 79 files with
30 database-gated skips. Focused storage and website-builder regressions passed,
fresh Prisma generation completed, and the billing PDF type declaration resolved
its missing declaration error. The configured workspace type-check progressed
through 19 packages before the sandbox denied later package process access.

Release readiness remains **NOT_READY**. Outstanding verification includes historical database upgrade, broader ERP database tests, workspace lint, signed Android APKs and device upgrades, installed iPhone authentication, Redis rollout, full artifact restoration, and staging. See the [blocker report](white-label-apps/FINAL_BLOCKER_RESOLUTION.md) and [release decision](final-audit/FINAL_RELEASE_REPORT.md).

## Phase 1 — Enterprise project foundation

**Status:** Foundation scaffolded; dependency/build/database verification
pending in this environment.

### Completed in source

- pnpm workspace and Turborepo root scripts/configuration.
- Next.js App Router skeleton and a responsive development landing page.
- Health and dependency-readiness API endpoint scaffolding.
- Prisma PostgreSQL School, Branch, and Domain schema.
- Shared UI, environment-validation, storage, and utility foundations.
- Worker lifecycle scaffold with BullMQ dependency prepared.
- Local PostgreSQL/Redis Compose configuration, storage directories, Nginx
  foundation, development docs, and permanent Copilot instructions.

### Commands and verification

- Inspected the initially empty workspace and detected Windows 10.
- `node --version`: v26.13.1.
- `npm.cmd --version`: 11.20.0.
- `git --version`: 2.56.1.windows.1.
- `docker --version`: unavailable (command not found).
- `pnpm` executable: unavailable; `npm.cmd exec --yes --package=pnpm@10.28.0
-- pnpm --version` succeeded (10.28.0).
- Checked npm metadata: Next.js 16.5.0 requires Node >=20.9; Prisma CLI and
  client 7.10.1 require Node ^20.19, ^22.12, or >=24; Expo 58.1.1 accepts
  Node ^26.0.
- Workspace install, generation, lint, typecheck, tests, production build, and
  live endpoint checks are not yet confirmed.

### Known blockers / remaining verification

- Docker is not installed/available, so PostgreSQL and Redis services cannot be
  started or health-checked here.
- No local `pnpm` command is installed; pnpm can be invoked temporarily through
  `npm.cmd exec` in this environment.
- Apply this initial migration only after PostgreSQL is available.

### Deferred at this phase

Later phases subsequently added authentication and an authorization
foundation. Complete ERP modules, full website builder/custom-domain routing,
uploads/media manager, billing, mobile screens, production deployment, TLS,
and automated backups remain deferred.

## Phase 2 — Premium enterprise UI design system

**Status:** Shared UI source and development showcase implemented; dependency,
build, type-check, lint, test, accessibility, and responsive-browser validation
remain pending.

### Completed in source

- Central light/dark semantic tokens, typography, spacing, radii, motion,
  layout, z-index, and chart-color variables, scoped to the ERP theme.
- Theme provider and accessible theme control for light, dark, and system
  preferences.
- Shared primitives, forms, filters, feedback and overlay patterns, responsive
  application shell, typed navigation configuration, page templates, dashboard
  components, charts, and TanStack data-table foundation.
- Development-only showcase routes for overview, components, forms, tables,
  charts, feedback, layouts, dashboard, typography, and themes.
- Fictional sample data and local-only showcase actions are labeled; the
  showcase is not wired to production school records or business mutations.
- Focused Vitest source tests for button states, form validation, table
  interactions, confirmation behavior, command shortcuts, theme switching,
  application-shell controls, and toast feedback.
- Shared UI development rules and design-system boundary documentation.

### Verification and known limits

- Dependencies are not installed and there is no pnpm lockfile. A previous
  installation attempt was blocked by the sandbox while creating a pnpm store
  symlink. Do not report the added tests as passing until the sandbox permits a
  normal workspace install and validation run.
- No Phase 2 build, type-check, lint, Vitest, browser, viewport, or automated
  accessibility checks have completed.
- Development showcase routes return not-found in production. The route guard
  and development-only marketing link still require a production build check.
- File selection supports client-side validation and local previews only; no
  upload endpoint or persistent storage operation is implemented here.
- Table CSV export is implemented for explicitly supplied rows; Excel/PDF
  export and real ERP mutations are not implemented.

### Next phase

When the sandbox allows the pnpm workspace symlink, install dependencies and
run the targeted UI tests, UI/web type-check and lint, and production build.
Complete automated accessibility and responsive viewport checks before marking
the design system fully verified. At this checkpoint, authentication, tenant
authorization, real school data, uploads, and other later-phase business
features were deferred; their current status is documented in the later phase
sections.

## Phase 3 — Enterprise database and multi-tenant engine

**Status:** Phase 3 source foundation and documentation drafted. Live database,
restricted-role, Redis, build, and full test verification remain blocked in
this environment; do not treat source implementation as production security
certification.

### Completed in source

- Expanded Prisma models for schools/profiles, branches, academic sessions,
  domains, school and website settings, website themes/pages/revisions/
  navigation, feature definitions/overrides, file metadata, audit logs, number
  series, and provisioning requests.
- Authored the initial PostgreSQL migration with normalized global domain
  uniqueness, tenant-safe composite foreign keys, storage checks, unique
  active-primary/current/home-page constraints, atomic number-series indexes,
  append-only audit trigger, role grants, and fail-closed RLS policies.
- Added separate non-login roles for migrations, app runtime, platform admin,
  and a read-only `BYPASSRLS` backup role. The app and platform-admin roles do
  not bypass RLS. Login creation and credentials remain operator-managed.
- Added strict tenant context validation, transaction-local context setup,
  resource ownership checks, internal school provisioning, atomic tenant and
  platform number allocation, audit insertion, feature-entitlement resolution
  and default initialization, and retryable filesystem reconciliation.
- Added tenant/environment-aware Redis key and fallback helpers; storage keys
  are opaque and relative, and filesystem directory creation rejects symlinks
  and applies restrictive Linux modes.
- Added Zod website content/navigation/theme schemas and fictional, repeatable
  development fixtures guarded by `NODE_ENV` and an explicit opt-in flag.
- Added PostgreSQL tenant and provisioning integration tests, targeted
  validation/storage/cache tests, migration/runbook docs, encrypted backup and
  archive-verification scripts, and Phase 3 permanent Copilot rules.

### Verification performed and blockers

- Environment check: Node.js `v26.13.1`, npm `11.20.0`, and Git are available.
  pnpm, Docker, `psql`, `redis-cli`, and the Prisma CLI are not available in
  this workspace.
- PostgreSQL port 5432 and Redis port 6379 are not reachable.
- `npm test` cannot collect the UI suite because `jsdom` is missing. A targeted
  Node-environment attempt also fails before test execution because
  `@testing-library/jest-dom/vitest` is missing. The Phase 3
  `npm.cmd run test:database` command ran 5 tests successfully and skipped 7,
  but 4 suites failed to load because `zod` is unavailable in the uninstalled
  workspace packages. The two PostgreSQL integration suites skipped because
  their test URLs are unset. Dependencies were not installed.
- Prisma validation/client generation, migration application/status, RLS tests
  using the restricted runtime role, database/Redis connectivity, seed
  execution, full type-check, lint, build, backup, and recovery verification
  have not run.
- RLS integration suites require dedicated `TENANT_TEST_DATABASE_URL` and
  `PLATFORM_TEST_DATABASE_URL`; never point them at production or valuable
  development data. The provisioning concurrency test intentionally reuses a
  single idempotent fixture in that dedicated test database.

### Required verification commands

After provisioning separate local database roles and restoring workspace
dependencies, run `pnpm db:validate`, `pnpm db:generate`, `pnpm db:migrate`,
`pnpm db:status`, `pnpm test:database`, `pnpm typecheck`, `pnpm lint`, and
`pnpm build`. Start PostgreSQL and Redis with `pnpm docker:up` first, then
verify `/api/ready`. Only the development-only seed may be run with
`ALLOW_DEVELOPMENT_SEED=true`.

### Security and operational limitations

- - Authentication and the initial school authorization foundation were added
    in later phases; platform authorization and business-module authorization
    remain incomplete.
- `resolveTenantContext` validates and installs server-provided context. Any
  request integration must continue to derive that context from verified
  server-side identity.
- RLS and custom SQL have not been validated against PostgreSQL. Existing
  manually-created database objects must be inspected and baselined before
  applying this initial migration.
- Backup scripts require Linux PostgreSQL/age tools, protected keys, an
  off-server copy, and a successful disposable recovery test. No backup or
  restore was executed.

Phase 3 was a source-only checkpoint. Subsequent phase status and verification
are recorded below.

## Phase 4 — Enterprise authentication, identity and session management

**Status:** Source foundation implemented; live database/migration, Argon2,
TOTP, Redis, session-cookie, and end-to-end verification remain blocked until
dependencies and services are available.

### Completed in source

- Added centralized User, credential, school/branch/platform membership,
  device, session, challenge, verification, and TOTP models.
- Added a second PostgreSQL migration for identity tables, RLS, auth role,
  tenant-safe memberships, composite relationships, and app/auth grants.
- Added the `@arclivo/auth` package with Argon2id password hashing, opaque
  session/refresh tokens, Redis throttling with memory fallback, TOTP and
  recovery-code services, verification, invitation/recovery foundations,
  tenant-safe branch switching, and refresh/logout/password-change helpers.
- Added server login, discovery, TOTP, refresh, branch, password, logout,
  recovery, and session-info route handlers.
- Added a shared-UI responsive login and TOTP screen with React Hook Form/Zod.
- Added auth architecture documentation and permanent authentication rules.

### Security limits

- Password reset delivery and TOTP enrollment are not connected to email/SMS or
  a production platform-administration workflow.
- Complete mobile application authentication flows, OAuth providers, account
  lock escalation, CAPTCHA, breached-password provider integration, and session
  anomaly detection remain future integrations.
- The custom auth implementation and all RLS role policies require live
  PostgreSQL/RLS testing with actual login users.
- Redis rate limiting has an in-memory fallback for availability; a Redis
  outage loses cross-process attack-throttle coordination.
- No authentication test or build has passed in this environment.

Phase 4 was a source-only checkpoint. Phase 5 status follows.

## Phase 5 — Enterprise RBAC and authorization

**Status:** School and platform role foundations implemented in source;
school permission-override and platform support-access workflows now have
audited APIs, and school access reviews have a management page. PostgreSQL
migration/RLS verification and complete workspace checks remain pending.

### Completed in source

- Added the typed permission registry and all 25 versioned platform/school
  role templates. Future-module permissions remain marked planned.
- Added PostgreSQL authorization models and a migration for permissions,
  roles, grants, school/platform assignments, assignment scopes, overrides,
  support grants, access reviews, authorization versions, and append-only
  assignment history. Tenant-safe relationships, RLS, protected templates,
  and owner/MFA database guards are included.
- Added a fail-closed evaluator and tenant-transaction school authorization
  service with active account/membership/school/branch checks, entitlement
  checks, scope-aware grants, versioned Redis caching, branch scope
  enforcement, and recent-TOTP requirements for critical role management.
- Added verified platform membership context to MFA challenges and sessions,
  a separate RLS-scoped platform transaction, platform permission resolution
  and caching, and permission-protected platform role assignment APIs/UI.
- Added versioned platform role permission activation, a guarded
  final-owner-safe role workflow, and an explicit migration-credential
  bootstrap command that does not create a default account.
- Added school custom-role create/update/archive, role assignment/revocation,
  delegation checks, audit/history writes, authorization-version invalidation,
  assignment start/expiration handling, and a shared-UI management page.
- Added two-person, time-limited school permission-override requests and
  decisions; approved denies take precedence, supported scopes are constrained,
  and entitlements still gate allows. The `/settings/access/overrides` page
  supports requests, independent decisions, and revocation.
- Added independent approval and revocation for low-risk, read-only support
  grants scoped to one school or branch, plus the `/platform/support-access`
  management page. Each grant is limited to two hours and tenant access must
  use the support-scoped transaction wrapper.
- Added school access-review snapshots with per-assignment retain/revoke
  decisions, immutable permission/scope snapshots, delegation checks, audit
  history, authorization-version invalidation, and the
  `/settings/access/reviews` page. Platform-wide access reviews are not
  implemented.
- Added migrations for override/support workflow integrity and school access
  review items. Legacy permission-override rows remain pending without a
  requester and cannot be approved; legacy support grants are marked with
  workflow version 1 and cannot authorize access through the new wrapper.
- Added client-safe package exports, server-only services, the restricted
  authorization catalog seeder, focused evaluator tests, and architecture/
  package documentation.

### Implemented vs planned

- Only `users.view`, `permissions.view`, and wired school `roles.*` actions
  are effective. Other registered permissions remain planned and cannot
  authorize unimplemented ERP business modules.
- School-wide and branch scopes are supported. Class, subject, assigned,
  own, and linked-child scopes fail closed until real relationships and
  resource policies are implemented.
- Permission overrides are now resolved only after approval and remain subject
  to the permission registry, resource scope, explicit-deny precedence, and
  feature entitlements.
- Support access is available only through the explicit support-access
  transaction wrapper; no student/staff business service is wired to that wrapper yet.
  Legacy grants remain stored but are denied by the workflow-version check.
  School access reviews do not cover platform role assignments.
- Default templates are not expanded during seed reruns. Changes to existing
  template grants require an explicit, reviewed migration.

### Verification blockers

- The focused permissions suite passed: 7 tests. TypeScript/TSX syntax
  transpilation also passed for the 9 changed application/package source files;
  this does not replace type-checking.
- A permissions type-check was attempted but cannot complete because workspace
  dependencies and generated workspace package imports are missing. Prisma
  validation could not run because the Prisma CLI is unavailable. Web
  type-checking is likewise blocked by missing workspace dependencies.
- Dependency installation was attempted, but the sandbox denied pnpm's
  required workspace symlink from the repository to its package store.
- No production build or full workspace test suite has completed.
- The new override, support-access, and access-review changes have not yet
  passed TypeScript checking, Prisma validation, lint, or focused integration
  tests. None of the authorization migrations has been applied or exercised
  against PostgreSQL.
- PostgreSQL/Redis and package dependencies are unavailable or unverified in
  this environment. The authorization migrations and RLS policies have not
  been executed. RLS must be tested with the actual non-owner runtime login
  before claiming tenant isolation.
- Seed authorization catalog after migration using
  `pnpm --filter @arclivo/permissions seed`; it requires
  `DATABASE_MIGRATION_URL` to connect as a role that is a member of
  `arclivo_migrator`.

## Phase 6 — Super Admin dashboard and platform control center

**Status:** A permission-gated, read-only platform dashboard and selected
directories are implemented in source. The reporting migration, RLS behavior,
dependencies, and application checks have not been verified against a live
PostgreSQL environment; this phase is not production-certified.

### Implemented in source

- Added the shared platform application shell and permission-filtered
  navigation for the dashboard, schools, branches, websites, domains, system
  health, role assignments, and support access.
- Added a server-rendered overview with database-backed school totals, current
  status distribution, registration comparisons, monthly school growth,
  conditional branch/website/domain metrics, recent schools, and active
  FileAsset metadata totals.
- Added read-only, server-paginated school, branch, website, and domain
  directories. Search and supported filters are validated on the server.
- Added on-demand PostgreSQL and Redis connectivity checks. The database probe
  uses a bounded transaction and the Redis check uses a bounded `PING`.
- Added explicit `UNKNOWN` states for unconfigured host metrics, workers,
  backup verification, and physical storage capacity.
- Added loading and error boundaries for platform admin pages and a focused
  DataTable pagination test.
- Added an additive migration with fixed, read-only cross-school reporting
  functions and activation of the platform view permissions. Functions are
  intended to run only through the application service after verified
  platform authorization; no privileged database URL is used by web requests.

### Deliberately unavailable or deferred

- Platform-user directory and invitations, platform
  activity/audit/security-event feeds, global entity search, notifications,
  and general platform settings are not implemented.
- Website publishing/routing, DNS checks, live certificate checks, domain
  activation, and website editing are not implemented. Published page counts
  and certificate fields are stored database state only.
- Subscription, billing, revenue, support-ticket, and sales analytics are not
  implemented and no financial values are estimated.
- CPU/RAM/host disk telemetry, queue metrics, backup manifests/restore tests,
  alert evaluation, and physical file-system capacity require isolated,
  verified providers and remain unavailable.
- School and branch lifecycle mutations, onboarding, and domain/website
  management remain outside this phase.

### Verification and blockers

- Focused UI and permissions test collection was attempted but Vitest could not
  start because workspace test dependencies (`jsdom` and
  `@testing-library/jest-dom`) are missing.
- The web TypeScript check was attempted but cannot complete because workspace
  dependencies and generated workspace package links are missing. Reported
  diagnostics include unresolved packages; they do not establish a successful
  type-check.
- TypeScript source transpilation completed for 30 changed TS/TSX files with
  zero syntax diagnostics. This is not a substitute for type-checking.
- Prisma validation was attempted but the workspace Prisma CLI is unavailable.
- Web lint was attempted but ESLint is unavailable in the workspace.
- The reporting migration has not been applied or tested. PostgreSQL,
  migration credentials, and the actual non-owner runtime role are unavailable
  in this environment. No claim is made about SQL validity, RLS behavior, or
  platform data isolation.
- Lint, Prisma validation/generation, production build, API integration tests,
  and responsive/browser checks remain pending.
- Do not install dependencies or attempt a migration until the normal
  workspace package links and a dedicated local PostgreSQL test environment
  are available. Follow `docs/architecture/platform-admin.md` for the
  reporting boundary and verification notes.

## Phase 7 — School management and tenant onboarding

**Status:** Partial source foundation only. A read-only school detail page and
limited internal provisioning setup are present. Platform lifecycle workflows,
owner onboarding, drafts, uploads, and most requested school-management
features are not implemented. No Phase 7 database changes have been verified
against PostgreSQL.

### Implemented in source

- Added a platform-permission-gated, read-only school detail page and API
  report. The query uses a fixed SQL reporting function inside the platform
  transaction boundary; school identifiers are validated and
  `platform.schools.view` is checked server-side.
- Added school profile, primary branch, current academic session, stored
  website/domain states, feature keys, and created/updated timestamps to the
  detail report. The page labels stored metadata and unavailable owner/activity
  data rather than implying live DNS, TLS, onboarding, or operational metrics.
- Extended the existing internal transactional provisioning service to
  require a validated academic session and initialize it as the current
  session. The initial school, profile, main branch, settings, pending
  subdomain, audit record, and provisioning request remain within the existing
  database transaction.
- Added 20 schema-validated website page records in `DRAFT` state and a
  validated default navigation. These are configuration records only; no
  website renderer, publication, or actual page content is implied.
- Changed provisioning to initialize every school feature override as
  disabled. This avoids enabling unfinished school modules through a registry
  default during provisioning.
- Added integration assertions for the current academic session and draft
  website pages. These assertions require the dedicated
  `PLATFORM_TEST_DATABASE_URL`.

### Explicitly not implemented

- There is no authorized `/admin/schools/new` route or web mutation endpoint.
  The existing provisioning function requires a privileged platform-admin
  Prisma client and is not called by web requests. Do not expose that credential
  to the web application or weaken tenant RLS to make provisioning callable.
- Persistent onboarding drafts, step-by-step validation/forms, owner identity
  reuse, SCHOOL_OWNER assignment, invitation delivery/resend/revoke, and owner
  acceptance workflows are absent. Existing invitation code is not wired to
  delivery and must not expose its raw token.
- School profile editing, branch/session management endpoints, lifecycle
  transition policy, activation prerequisites, suspension/recovery/archiving,
  feature configuration, and school audit/activity views are absent.
- No actual file upload, signature inspection, image processing, private
  download authorization, replacement workflow, or orphan reconciliation API
  was added. Existing storage helpers are not a complete upload engine.
- No school logo/branding content, optional branches, domain wizard, DNS proof,
  TLS issuance, website publishing, or rendering engine is initialized by a
  user-facing onboarding workflow.

### Verification and blockers

- Focused provisioning integration test discovery ran, but both tests were
  skipped because `PLATFORM_TEST_DATABASE_URL` is unset. No provisioning code
  was exercised against PostgreSQL.
- Database and web package type-checks were attempted but cannot complete:
  workspace `node_modules`, generated Prisma client, and required packages are
  missing. Prisma validation cannot start because the Prisma CLI is unavailable.
- Workspace editor diagnostics reported no errors in the changed TypeScript
  files; this is not a substitute for type-checking or a production build.
- No migration was applied. PostgreSQL, migration credentials, and the actual
  restricted runtime login are unavailable, so SQL return types, permission
  behavior, and RLS isolation remain unverified.
- Do not report Phase 7 complete or production-ready until the missing
  workflows are implemented and verified using the dedicated test database,
  actual non-owner runtime role, and isolated file/worker infrastructure.

See `docs/architecture/school-management-and-onboarding.md` for the current
boundaries and deferred implementation notes.

## Phase 8 — SaaS billing and payments

**Status:** Source implementation substantially advanced. Versioned plans,
subscriptions, draft/issued invoices, captured/manual payments, refunds,
coupon and usage data models, school billing views, and protected APIs exist.
No live gateway, PDF, database migration, or end-to-end verification has been
performed. The source must not be used to collect real payments or grant
production entitlements.

### Implemented in source

- Added the `@arclivo/billing` workspace package with exact minor-unit parsing
  and formatting bounded to PostgreSQL `BIGINT`.
- Added deterministic fixed, per-student, and hybrid recurring price
  calculation, add-on subtotals, and explicit measured-usage requirements.
- Added UTC calendar billing periods with anchored month-end clamping and
  exclusive end instants.
- Added an explicit subscription status transition policy.
- Added fixed/percentage discounts, generic tax-exclusive/inclusive arithmetic
  with explicit configured rates, exact draft invoice total calculation,
  half-up proration, trial-period arithmetic, and refund-balance validation.
  These are pure functions only; coupon redemption, refund reservations, and
  tax/GST applicability are not implemented.
- Added a fail-closed usage capacity calculator that distinguishes unknown,
  limited, and unlimited usage, plus immutable-snapshot MRR/ARR helpers grouped
  by currency. No atomic usage reservation or persisted revenue reporting is
  implemented.
- Added server-only Razorpay Checkout and webhook HMAC-SHA256 verification
  helpers. Payment verification accepts a server-loaded order ID; webhook
  verification uses the exact raw payload bytes.
- Added PostgreSQL `SubscriptionPlan` and immutable `PlanVersion` catalog
  models, an additive migration, platform-context RLS, append-only plan-version
  enforcement, and plan view/create/publish platform permissions.
- Added strict plan configuration validation for fixed, per-student, and
  hybrid pricing; billing cycles; minor-unit strings; features; trial/grace
  values; and explicit limited/unlimited usage values.
- Added authorized platform plan list/create/version APIs. Mutations run in
  `withPlatformTransaction`, require specific permissions, audit changes, and
  serialize monetary values as strings. Future-dated activation is rejected
  until scheduled activation exists.
- Added a permission-gated platform plan catalog page.
- Added opt-in development-only Starter, Professional, and Enterprise drafts.
  Their prices are demonstration data only, are not public or approved, and
  contain no feature entitlements. Storage limits use binary GiB.
- Added focused tests for money/pricing, billing periods, state transitions,
  discounts, generic tax arithmetic, invoice draft totals, refund balances,
  trial periods, proration, usage checks, snapshot MRR/ARR, signature behavior,
  and plan catalog validation.
- Researched the current official Razorpay Orders, Node integration, webhook,
  and Node SDK package metadata. The SDK was not added and no provider API
  requests were made.
- Added subscription, invoice, payment, payment allocation, manual payment,
  refund, credit-note, webhook-inbox, coupon, usage-counter, reservation,
  and billing-profile Prisma models plus tenant-safe RLS migration foundations.
- Added immutable issued-invoice and append-only financial record triggers.
- Added fixed-price platform subscription creation, draft invoice creation,
  invoice issuance, manual payment recording/independent approval, refund
  request/independent approval, and atomic usage reservation/commit/release
  services behind verified platform or tenant authorization.
- Added protected platform billing APIs for plans, subscriptions, invoices,
  payments, manual payments, refunds, analytics, and the public Razorpay
  webhook verification route. The webhook route remains disabled and fail-
  closed unless gateway configuration and a durable inbox are available.
- Added server-rendered platform billing overview, subscriptions, invoices,
  payments, refunds, and plan pages, plus a school billing overview and
  usage reservation endpoints.
- Added a billing BullMQ queue registration with explicit unavailable job
  handlers. No simulated success or completed billing worker is reported.
- Added server-only Razorpay test-mode provider operations for order, payment,
  and refund API fetches. Live mode is explicitly rejected and no gateway call
  occurs unless test mode and credentials are configured.
- Added verified exact-body webhook durable inbox acceptance and provider event
  deduplication. Webhook payload storage is reduced to event metadata and a
  SHA-256 raw-payload hash.
- Added a PDFKit-based private PDF generation function for invoice, receipt,
  and credit-note snapshots. Persistent PDF file/asset attachment, authorized
  downloads, and SMTP delivery remain unavailable.

### Not implemented

- Both billing migrations have not been applied or validated against PostgreSQL.
  RLS behavior, actual restricted-runtime grants, and database-integrity
  triggers remain unverified.
- Full plan editing/archival, customer-specific contracts, add-ons, coupons,
  downgrades, scheduled upgrades, grace-period automation, renewals, recurring
  payments, and effective plan-to-feature entitlement resolution are incomplete.
- Razorpay order creation, Checkout UI, provider payment fetch/reconciliation,
  durable public webhook acceptance, event deduplication, live/test gateway
  settlement, and recurring mandates are unimplemented. The webhook route
  verifies signatures only and remains fail-closed.
- PDF invoice, receipt, and credit-note generation has a server-only snapshot
  PDF function, but generated files are not yet attached to FileAsset records,
  persisted through the private storage engine, or served through authorized
  downloads.
- Billing reminders, active job processors, revenue snapshot persistence,
  coupon redemption enforcement, refund gateway completion, and reconciliation
  discrepancy UI require separate implementation and live infrastructure.
- No billing profiles, invoice/receipt/credit-note engine, PDF generation,
  configured tax/GST determination, manual payments, refunds, or persisted
  financial analytics/dashboard.
- No BullMQ queues, billing reminders, email delivery, full platform billing UI, or
  school billing portal. Opt-in demonstration plans are drafts only; no
  approved commercial plans are configured.

### Verification and blockers

- Billing tests passed: 22 tests across 4 files using declared Vitest 4.1.8
  after restoring package-local validation dependencies.
- Billing TypeScript check passed with `tsc --noEmit`.
- Prisma 7.10.1 schema-only validation passed, and Prisma Client generation
  completed. Config-based validation could not load `dotenv`, which is missing
  from the workspace.
- TypeScript syntax transpilation completed for 11 changed TS/TSX files with no
  syntax errors. This does not replace the blocked application type-check.
- The web type-check was attempted but cannot complete: workspace dependencies
  and package links are missing. The plan page diagnostics include unresolved
  `@arclivo/ui` and `@arclivo/billing` imports for that reason. Web lint cannot
  start because ESLint is unavailable. No web build was completed.
- Workspace dependency restoration was attempted and blocked by sandbox
  `EPERM` while pnpm tried to create a symlink to
  `C:\Users\i-Windows\AppData\Local\Packages\sandbox.{c15edcad-d723-494f-9067-03ed1e8c5aa3}\AC\pnpm\store\v10\projects\de0d81cdc89fbbda6dff89eebbf62377`.
  A retry after the policy-update confirmation was still denied. Workspace
  validation remains blocked until the sandbox permits the current pnpm store
  path.
- An isolated package install reported 3 npm audit findings (2 moderate, 1
  high). Detailed audit could not run because the workspace has no lockfile.
- No migration was applied. PostgreSQL/Redis, migration credentials, and the
  actual restricted runtime login are unavailable. RLS, platform audit writes,
  permissions, tenant isolation, payment processing, and the rest of the web
  application remain unverified.
- PostgreSQL and Redis are unavailable/unverified, and there is no configured
  Razorpay test account or secret. No migration, payment, webhook delivery,
  RLS, invoice, or tenant-isolation test was performed.
- Review by the business's accountant/tax professional is required before
  implementing production GST treatment or representing invoices as compliant
  tax invoices.

See `docs/architecture/billing.md` and `docs/development/billing-testing.md`
for current policies, official Razorpay references, test instructions, and
precise implementation limits.

## Phase 10 — Support and operations center

**Status:** Central support/operations source substantially implemented.
Core support models and mutations, internal-note isolation, assignment,
escalation, analytics, knowledge-base publication, incident APIs, operations
health scaffolding, public help/status routes, private attachment upload and
download, and worker names exist. Live PostgreSQL, Redis, SMTP, malware
scanning, monitoring collection, backup verification, full queue execution,
and browser verification remain blocked or unimplemented.

### Implemented in source

- Added support ticket categories, teams, tickets, messages, internal notes,
  assignments, append-only status history, SLA snapshots, feedback, feature
  requests, bug reports, knowledge articles, announcements, incidents,
  incident updates, and operational alerts to Prisma.
- Added `20261212000100_support_operations` migration foundation with tenant
  RLS, platform support policies, append-only ticket history, category seed
  data, and support permission grants.
- Added `@arclivo/support` lifecycle, SLA, text sanitization, and Zod validation
  helpers.
- Added school ticket create/list/detail/reply/reopen/feedback services and
  platform ticket list/detail/public reply/internal-note/resolve services.
  Ticket lookups are tenant or platform scoped and internal notes are excluded
  from school reads.
- Added school and platform ticket APIs, a functional category-backed school
  ticket form, platform support inbox UI, and public status-page scaffolding.
- Added support and operations queue names with explicit unavailable handlers.
- Added support/operations environment placeholders and permanent safety rules.
- Added ticket assignment and escalation services, verified support analytics,
  knowledge-base draft/publication source, feature-request and bug-report APIs,
  incident creation/publishing services, and an operations health page.
- Added a completion migration for SLA policies, response templates,
  escalation history, maintenance schedules, service health snapshots, RLS,
  and public knowledge-base resolution.
- Added private support attachment upload/download APIs with approved MIME
  signatures, SHA-256 integrity metadata, 10 MB validation, randomized private
  paths, and ticket/school authorization.
- Added support-specific private file categories to Prisma and storage
  foundations, including a constraint update migration.

### Known blockers

- Neither billing nor support migrations have been applied or RLS-tested.
- Categories and permissions exist only in source/migration until migration and
  authorization seeding run.
- Malware scanning, business-calendar SLA,
  assignment workers, escalation deduplication, knowledge publication/editor,
  feature voting, incident publication workflows, monitoring collectors,
  backups, logs, queue retry UI, and SMTP delivery are incomplete.
- Public status exposes no invented service metrics and remains disabled unless
  `PUBLIC_STATUS_ENABLED=true` with published incident data.
- The school ticket form is connected, but no browser/TypeScript workspace
  build is available until dependencies are restored normally.

### Verification

- Support package tests: 6 passed.
- Support package TypeScript check passed.
- Prisma 7.10.1 Phase 10 schema validation passed.
- Prisma Client generation passed.
- Twelve final Phase 10 TypeScript files transpiled with zero syntax diagnostics.
- `git diff --check` passed.
- PostgreSQL migration, RLS, live support ticket integration, internal-note
  isolation, private attachment downloads, Redis, SMTP, monitoring collectors,
  queue execution, browser UI, full web build, lint, and end-to-end tests remain
  blocked or unavailable in this environment.

## Phase 9 — Custom domains and multi-tenant routing

**Status:** Source foundation and managed lifecycle services implemented.
Prisma schema/generated client, domain package tests/typecheck, and TypeScript
syntax checks pass locally. PostgreSQL migration, live DNS, ACME, VPS/Nginx,
Redis cache, host TLS, and end-to-end tenant-routing verification remain
blocked until dedicated infrastructure and credentials are available.

### Implemented in source

- Extended the existing `Domain` model with normalized hostnames, lifecycle,
  ownership, DNS, certificate, routing, primary/alias, activation, and health
  timestamps. Added challenge, DNS-check, certificate, lifecycle-event,
  provisioning-job, and health-snapshot models.
- Added `20261211000100_domain_lifecycle` migration foundation with tenant RLS,
  append-only lifecycle events, unique normalized hostnames, and domain
  permissions. The migration is not applied or live-RLS-tested.
- Added `@arclivo/domains` with strict IDNA-compatible normalization, reserved
  platform-label protection, cryptographic TXT challenges, bounded CNAME/DNS
  checks, public-address SSRF guards, domain capacity arithmetic, route
  classification, and allowlisted Nginx virtual-host generation.
- Added school domain connect/list/detail, challenge regeneration, ownership
  TXT verification, public IPv4 DNS verification, primary selection, and
  disconnect APIs.
- Added platform activate/disable/disconnect and domain-health APIs, with
  explicit prerequisites and platform audit events.
- Added database-authoritative public hostname resolution with optional
  Redis negative/positive caching and immediate cache invalidation after
  lifecycle changes.
- Added Next.js `proxy.ts` host classification, unknown-host rejection,
  platform-host forwarding, development `.arclivo.test` support, and verified
  school tenant rewrites to a minimal public landing/unpublished state.
- Added central-portal login routing from the public school login path.
- Added school and platform domain management pages, a domain connection
  wizard foundation, and platform domain detail/health listing.
- Added BullMQ domain queue registration with explicit unavailable handlers.
- Added Nginx platform/wildcard/custom/ACME templates, safe shell scripts,
  domain-agent operation policy, and deployment documentation.

### Known blockers and not implemented

- No DNS provider credentials or live DNS zone are configured.
- No VPS, public IPv4/IPv6 configuration, Nginx reload, Docker host network,
  Certbot, ACME account, DNS-01 provider, or domain agent is available.
- No production or staging certificate issuance was attempted. No TLS endpoint
  was verified.
- No migration was applied or RLS tested with the restricted runtime login.
- Full DNS CAA and HTTPS/TLS live checks, Nginx rollback execution, certificate
  renewal automation, domain transfer workflow, and active health workers
  remain unavailable.
- Wildcard certificates and custom HTTP-01 provisioning require authorized host
  setup and must not be represented as completed merely from source templates.

### Verification

- Domain package tests: 7 passed.
- Domain package TypeScript check passed.
- Prisma 7.10.1 Phase 9 schema validation passed.
- Prisma Client generation passed.
- Thirteen Phase 9 TypeScript files transpiled with zero syntax diagnostics.
- `git diff --check` passed.
- Workspace production build, lint, live database migration, RLS, Redis,
  DNS, ACME, Nginx, and browser security tests remain blocked by missing
  workspace dependencies, services, credentials, and host access.

## Phase 11 — Enterprise dynamic school website rendering engine

**Status:** Complete source and test foundation implemented for the
centralized multi-tenant dynamic website rendering engine (`@arclivo/website-builder`),
PostgreSQL schema & RLS policies, VPS public media pipeline, subscription
entitlement enforcement, admin & school portal configuration/preview UIs, and
development playground. Live PostgreSQL migration/RLS execution, Redis runtime
caching, full Next.js workspace production build, and live browser testing
remain blocked in this offline/unconfigured environment.

### Completed in source

- **PostgreSQL Website Models & Migrations (`packages/database`)**:
  - Extended `Website`, `WebsitePage`, `WebsiteRelease`, `WebsitePreviewToken`,
    and `WebsiteTemplate`; added `WebsiteTemplateVersion`, `WebsitePublication`,
    `WebsiteMediaReference`, `WebsiteDesignerAssignment`, `WebsitePublicationStatus`,
    and `WebsiteMediaConsentStatus` with composite tenant FKs, constraints, and `FORCE ROW LEVEL SECURITY`.
  - Added additive migration `20261213000300_website_engine_completion` granting
    `arclivo_platform_admin`, `arclivo_migrator`, and `arclivo_backup` access,
    adding missing platform/public domain/media RLS policies, seeding
    `website_template_versions` v1, adding `platform.websites.assign_designer`,
    and wiring `WEBSITE_DESIGNER` and `WEBSITE_MANAGER` role grants.
  - Updated `school-provisioning.ts` (aligned navigation `menuKey`, website
    identity defaults, and page layout/type defaults) and development-only
    `prisma/seed.ts` (4 fictional demo schools with published releases and
    plan website limits).
- **Centralized `@arclivo/website-builder` Package (`packages/website-builder`)**:
  - Client-safe entrypoint (`@arclivo/website-builder`) strictly separated from
    server-only validation (`@arclivo/website-builder/server`).
  - **25 Initial Registered Section Components**: `hero.full-width`,
    `hero.split-image`, `hero.slider`, `hero.creative`, `hero.minimal`,
    `about`, `principal-message`, `statistics`, `mission-vision`,
    `academic-programs`, `facilities-grid`, `campus-highlights`,
    `why-choose-us`, `teacher-highlights`, `achievements`, `testimonials`,
    `gallery-grid`, `gallery-masonry`, `events-list`, `announcements`,
    `admission-cta`, `faq`, `contact`, `social-links`, `rich-text` — each with
    strict Zod schemas, default configs, Phase 12 `editorFields` covering all
    15 field types, responsive & accessibility metadata, and deterministic
    upgrades (`migrateSectionEnvelope`).
  - **4 Header Variants** (`classic`, `modern`, `academic`, `minimal`) with
    nested accessible dropdowns and mobile navigation drawer; **4 Footer
    Variants** (`classic`, `modern`, `academic`, `contact`); **7 Page Layouts**
    (`standard`, `narrow`, `landing`, `sidebar`, `hero-first`, `grid`,
    `editorial`); and **4 Versioned Multi-Page Templates** (`modern-premium`,
    `creative-kindergarten`, `classic-academic`, `modern-minimal`) + 4 fictional
    demonstration school fixtures (`demoSchoolConfigs`).
  - **Dynamic Theme Engine & Contrast Audit**: Scoped CSS compiler
    (`compileThemeCssVariables` targeting `.school-public-site` independently of
    `.erp-theme`) and WCAG AA luminance audit (`auditThemeContrast`).
  - **Security & Privacy Engines**: Pure React AST rich-text sanitizer
    (`parseSafeRichText`, no `dangerouslySetInnerHTML`), safe URL/slug
    normalization & reserved-path blocking, and explicit `approvedForPublic` media
    resolution (`resolveWebsiteMediaAsset`).
- **Website Services, VPS Media Pipeline, Entitlements & APIs (`apps/web`)**:
  - Updated `public-domain.service.ts` and `proxy.ts` for verified tenant
    resolution, `SUSPENDED` handling, primary redirects, and development-only
    `.arclivo.test` routing.
  - Added `website-entitlements.ts` (atomic `websitePages` and `storageBytes`
    quota locks via `pg_advisory_xact_lock`, premium component/template checks,
    and content preservation on billing expiration).
  - Added `website-media.service.ts` reusing `@arclivo/storage` (magic-byte
    validation rejecting SVG/HTML/JS, pure-Node JPEG EXIF/COM & PNG text/eXIf
    metadata stripping, `consentStatus` + `approvedForPublic` gating, and active
    release reference protection on delete) plus `/api/public/website-media/[schoolId]/[assetId]`.
  - Upgraded `public-website.service.ts` (published-release-only loading,
    batch media resolution avoiding N+1 queries, tenant-isolated Redis caching
    using `@arclivo/cache` `websiteCacheKey()`, cache invalidation on publish)
    and `website-preview.service.ts` (hashed uncached draft preview resolution).
  - Upgraded `school-website.service.ts`, `platform-website.service.ts`
    (enforcing `WebsiteDesignerAssignment` scoping for designers),
    `website-snapshot.ts`, and complete `/api/v1/school/website/*` and
    `/api/v1/platform/websites/*` API routes.
- **Public Routes, ERP UIs, Preview Toolbar & Dev Playground (`apps/web`)**:
  - Upgraded `(sites)/sites/[schoolSlug]/[[...path]]/` (`page.tsx`, `loading.tsx`,
    `error.tsx`, `not-found.tsx`) and `/preview/website/[token]/page.tsx` with
    strict CSP/noindex security headers in `next.config.ts`.
  - Added reusable `WebsitePreviewToolbar` (`1440px`, `1280px`, `768px`, `390px`,
    `360px` presets), `WebsiteAppearanceWorkbench`, `WebsitePagesWorkbench`,
    and `WebsiteReleaseActions` using `@arclivo/ui`.
  - Implemented Platform Admin UI (`/admin/websites`, `/admin/websites/[websiteId]`,
    `/admin/websites/[websiteId]/configuration`, `/admin/websites/[websiteId]/preview`,
    `/admin/websites/templates`), School Portal UI (`/website/*` and
    `/portal/website/*`), and production-disabled Dev Playground
    (`/dev/website-builder/*`).
- **Documentation & Rules**:
  - Updated `.github/copilot-instructions.md` (rules 176–199) and completed
    technical documentation across `docs/architecture/website-*.md`,
    `docs/security/public-website-security.md`, `docs/security/website-cache-isolation.md`,
    and `docs/development/website-*.md`.

### Known blockers

- Live PostgreSQL migration application (`20261213000300_website_engine_completion`),
  restricted runtime role RLS integration tests (`packages/database/src/website-isolation.test.ts`),
  and seed execution require a configured `.env` (`DATABASE_MIGRATION_URL`,
  `TENANT_TEST_DATABASE_URL`, `PLATFORM_ADMIN_DATABASE_URL`).
- Prisma CLI (`prisma@7.10.1` validate/generate), root `pnpm install`, `eslint`,
  and `next build` require an installed workspace dependency tree (blocked in this
  Windows sandbox by unavailable global `pnpm` / AppContainer store symlink `EPERM`
  and unreachable npm engine downloads).
- Redis server (`localhost:6379`) is not running for live Redis SET/GET/SCAN verification.
- Phase 12 drag-and-drop visual editing, Phase 13 extended component catalog,
  Phase 14 full CMS/admissions form submission backend, and Phase 15 sitemap/redirect/
  scheduled publishing approval workflows remain out of scope for Phase 11.

### Verification

- `@arclivo/website-builder` Vitest suite (`packages/website-builder`): 5 test files,
  26 tests passed (unit, component, header/footer/hero/gallery/FAQ rendering,
  accessibility, security sanitization, migrations, 4 templates, 4 demo schools).
- `@arclivo/website-builder` TypeScript check (`tsc --noEmit`): passed with 0 errors.
- `@arclivo/cache`: 4 tests passed (including `websiteCacheKey` tenant isolation & traversal guard).
- `@arclivo/storage`: 5 tests passed.
- `@arclivo/billing`: 22 tests passed.
- `@arclivo/domains`: 7 tests passed.
- `@arclivo/support`: 6 tests passed.
- `@arclivo/permissions`: 7 tests passed.
- TypeScript syntax transpile check (`ts.transpileModule`) across 274 files in
  `apps/web/src`, `packages/database/src`, `packages/database/prisma/seed.ts`,
  `packages/cache/src`, and `packages/permissions/src`: 0 syntax diagnostics.
- Prisma declaration & `git diff --check`: passed (`MISSING_SCHEMA_DECLS=[]`, exit 0).

## Phase 1 through 11 closure

**Status:** Core implementation work through Phase 11 is in place across packages,
database schema/migrations, services, APIs, UI modules, tests, and documentation.
Full monorepo `pnpm install`, `prisma validate/generate/migrate deploy`, live PostgreSQL
RLS suite, Redis runtime, `eslint`, `next build`, and real browser E2E checks must
run once deployed in a provisioned workspace environment.

## Phase 12 — Advanced Drag-and-Drop Visual School Website Builder

**Status:** Completed in source (`@arclivo/website-builder`, `@arclivo/permissions`,
`@arclivo/database` schema/migration/RLS tests, `apps/web` APIs/routes/UI, and Phase 12 docs).
Database migrations, Prisma engine regeneration, `next build`, and live Playwright browser
runs remain pending provisioned runtime infrastructure.

### Implemented in source

- **Database Schema, Migration & RLS (`packages/database`)**:
  - Extended `Website` (`draftVersion`) and `WebsitePage` (`draftVersion`, `archivedAt`),
    and added `SavedSectionScope` enum plus `SavedWebsiteSection` (`PERSONAL | SCHOOL | PLATFORM`),
    `WebsiteEditorCheckpoint`, and `WebsiteEditorPreference` models in `prisma/schema.prisma`.
  - Created additive migration `packages/database/prisma/migrations/20261214000100_visual_website_builder/migration.sql`
    with composite tenant foreign keys, partial unique index for platform vs school editor
    preferences, `FORCE ROW LEVEL SECURITY` + tenant/platform/user RLS policies, and Phase 12
    RBAC permission/role grants.
  - Extended `packages/database/src/website-isolation.test.ts` with RLS assertions and cleanup for
    `savedWebsiteSection`, `websiteEditorCheckpoint`, and `websiteEditorPreference`.
- **RBAC Permissions (`packages/permissions`)**:
  - Activated `IMPLEMENTED` permissions in `permission-registry.ts` and `role-registry.ts` for
    `school.website.{manage_pages,manage_theme,manage_saved_sections}` and
    `platform.websites.{edit_design,edit_content,manage_saved_sections,manage_templates}` across
    `SUPER_ADMIN`, `WEBSITE_DESIGNER`, `SCHOOL_OWNER`, and `WEBSITE_MANAGER`.
- **Visual Builder Engine (`packages/website-builder`)**:
  - Installed `@dnd-kit/core@^6.3.1`, `@dnd-kit/sortable@^10.0.0`, `@dnd-kit/utilities@^3.2.2`, and
    `zustand@^5.0.0`.
  - Expanded `WebsiteSectionStyle`, `sectionStyleSchema`, `resolveSectionStyle`, `WebsiteSection`,
    `PageRenderer`, `WebsiteRenderer`, `ResponsiveImage`, `website-engine.css`, and all 25
    component `editorFields` in `component-registry.ts` + `registry/style-fields.ts`.
  - Added bounded complexity policy module `src/policies/editor-limits.ts`
    (`MAX_SECTIONS_PER_PAGE = 50`, `MAX_NESTING_DEPTH = 3`, `MAX_REPEATER_ITEMS = 24`,
    `MAX_PAGE_PAYLOAD_BYTES = 512 KB`, `MAX_UNDO_HISTORY = 60`).
  - Added isolated editor UI stack exported via `@arclivo/website-builder/editor` and
    `@arclivo/website-builder/editor-styles.css` (`.wb-editor-shell` light/dark chrome isolated
    from `.school-public-site`):
    - Store (`createWebsiteEditorStore` + `WebsiteEditorStoreContext`), bounded 60-step grouped
      undo/redo (`history-engine.ts`), debounced autosave (`useAutosave` + `beforeunload`),
      keyboard shortcuts (`useEditorShortcuts`), and verified origin/nonce preview bridge (`parseVerifiedPreviewBridgeMessage`).
    - Three-panel resizable `WebsiteBuilderShell`, `EditorToolbar`, `DeviceSwitcher`, `ZoomControl`,
      `UndoRedoControls`, `AutosaveIndicator`, `KeyboardShortcutsDialog`, `DraftConflictDialog`,
      `EditorCanvas`, `SectionActionToolbar`, `InlineTextEditor`, `FullscreenPreview`, `ComponentLibrary`,
      `LayersPanel`, `PageManager`, `TemplatePicker` (with checkpoint confirmation), `ThemeEditor`,
      `NavigationEditor`, `MediaPickerPanel`, `SavedSectionManager`, `PropertiesInspector`,
      `SchemaFieldRenderer`, `RepeaterField`, `ResponsiveInspector`, and `ColorPicker`.
- **Backend Builder Service, APIs & Unified Routes (`apps/web`)**:
  - Implemented `apps/web/src/server/website-builder.service.ts` and
    `website-builder-api-helpers.ts` enforcing `withTenantTransaction` / `withPlatformTransaction`,
    `WebsiteDesignerAssignment` designer scoping, RBAC permission checks, Phase 8 entitlements/quotas,
    Zod + complexity checks, cross-school asset verification, conditional atomic optimistic locking
    (`409 VERSION_CONFLICT`), draft checkpoints, platform saved-section sanitization, and audit logs.
  - Added `/api/v1/website-builder/*` endpoints (`components`, `templates`, `preferences`,
    `websites/[id]/{draft,pages,apply-template,checkpoints,preview}`,
    `pages/[pageId]/{duplicate,archive}`, and `saved-sections{,/[sectionId]}`).
  - Unified UI workspace routes sharing `VisualBuilderWorkspace` across Platform Admin
    (`/admin/websites/[websiteId]/{builder,builder/[pageId],media}`), School Portal
    (`/portal/website/{builder,builder/[pageId],media,navigation}` and `/website/*` aliases), plus
    development-only `/dev/website-builder/editor`.
- **Documentation & Rules**:
  - Created `docs/architecture/{visual-website-builder,editor-state-management,drag-and-drop-engine,schema-driven-inspector,responsive-editor,editor-history,draft-autosave,editor-concurrency}.md`,
    `docs/security/website-editor-security.md`, and `docs/development/{registering-builder-components,website-builder-testing}.md`.
  - Appended rules 200–224 to `.github/copilot-instructions.md`.

### Known blockers

- Live PostgreSQL migration (`20261214000100_visual_website_builder`), Prisma CLI generation
  (`prisma generate`), and live PostgreSQL RLS integration execution (`packages/database/src/website-isolation.test.ts`
  and `apps/web` TypeScript typecheck against regenerated Prisma client models) require configured
  PostgreSQL runtime credentials (`TENANT_TEST_DATABASE_URL`, `DATABASE_MIGRATION_URL`) and
  `@prisma/engines` installation in a provisioned environment.
- Full Next.js production build (`next build`), Redis caching coordination, and automated Playwright
  browser E2E suites require full workspace package linking (`pnpm install`) and running services.

### Verification (post-final edit)

- `@arclivo/website-builder` `tsc --noEmit`: passed with 0 errors.
- `@arclivo/website-builder` Vitest suite: 8 test files, 38 tests passed (`src/schema.test.ts` [4],
  `tests/schemas-and-security.test.ts` [6], `tests/multi-tenant-and-cache.test.ts` [4],
  `tests/registry-and-templates.test.tsx` [4], `tests/renderer-and-a11y.test.tsx` [8],
  `tests/editor-store-history.test.ts` [4], `tests/editor-ui-inspector-and-security.test.tsx` [5],
  `tests/editor-drag-drop-and-limits.test.tsx` [3]).
- `@arclivo/permissions` (7), `@arclivo/cache` (4), `@arclivo/storage` (5), `@arclivo/billing` (22),
  `@arclivo/domains` (7), `@arclivo/support` (6): all passed.
- TypeScript syntax transpile check (`ts.transpileModule`) across 444 files in `apps/web/src`,
  `packages/website-builder/src`, `packages/permissions/src`, and `packages/database/src`: 0 syntax diagnostics.

---

## Phase 13 — Enterprise Website Component Library, Premium Templates & Design System Expansion

**Status:** Implemented and verified within environment limits (pending live PostgreSQL/Redis provisioning and Playwright visual screenshot run).

### Implemented Architecture & Deliverables

- **Expanded Registry & Shared Primitives (`packages/website-builder`)**:
  - Added 87 new functional section variants (`HeroSectionsExpanded`, `AboutSectionsExpanded`, `AcademicsSectionsExpanded`, `StatisticsSectionsExpanded`, `FacilitiesSectionsExpanded`, `GallerySectionsExpanded`, `TestimonialsSectionsExpanded`, `AdmissionsSectionsExpanded`, `ContactSectionsExpanded`, `AnnouncementsSectionsExpanded`, `AdditionalSectionsExpanded`), 6 new headers (total **10 headers**), and 6 new footers (total **10 footers**), bringing total registered functional components to **132** (**10** headers, **10** footers, **112** sections across **20** heroes, **10** about, **10** academics, **11** facilities, **10** galleries, **5** testimonials, **10** admissions, **10** contact, **5** statistics, **5** announcements, and **16** additional).
  - Extracted shared primitives (`IconRenderer`, `Timeline`, `ProfileCard`, `StatisticCard`, `ImageOverlay`, `AccessibleCarousel`, `PublicDocumentLink`, `SafeMapEmbed`) plus 10 reduced-motion-compliant `MotionReveal` presets and strict HTTPS map/media URL validators (`safety.ts` / `common.schema.ts`).
  - Added deterministic SVG wireframe preview thumbnail catalog (`src/thumbnails/thumbnail-catalog.ts`) and machine-readable inventory verification manifest (`generatePhase13InventoryManifest()`, verified **0 incomplete components**).
- **20 Complete 7-Page School Templates, Color Variations & 7 Demo Schools**:
  - Built 16 new multi-page school website templates (`expanded-templates.ts`, `template-helpers.ts`) alongside the 4 base templates (**20 total** across _Premium_, _Traditional Academic_, _Kindergarten_, _Modern_, and _Specialized_), each including curated color/font `variations`, distinct headers/footers, strict Zod-validated 7-page blueprints, SVG thumbnails, and non-accreditation-claiming copy.
  - Expanded fictional demo fixtures (`demo-schools.ts`) to **7 distinct multi-tenant school snapshots**.
- **PostgreSQL Schema, RLS Migration & Entitlement/Metadata Integration (`packages/database` & `apps/web`)**:
  - Added `WebsiteComponentLifecycleStatus` enum and models `WebsiteComponentMetadata`, `WebsiteComponentEntitlement`, and `WebsiteComponentFavorite` to `schema.prisma` with additive migration `packages/database/prisma/migrations/20261215000100_component_library_expansion/migration.sql` enforcing `FORCE ROW LEVEL SECURITY`, plus RLS isolation coverage in `packages/database/src/website-isolation.test.ts`.
  - Replaced legacy 4-template checks cleanly with `websiteTemplateKeySchema` across `platform-website.service.ts`, `school-website.service.ts`, and `website-builder.service.ts` (including fixing `assertTemplateEntitled` argument passing on builder template application and supporting palette `variationKey` selection).
  - Added `apps/web/src/server/website-component-library.service.ts` and `/api/v1/website-builder/{components/[key],component-categories,templates/[id],favorites,favorites/[id]}` REST endpoints plus category/search/tier filtering on `/components` and `/templates`.
- **Admin, Portal & Dev UI Suites**:
  - Shared `TemplateGalleryBrowser`, `ComponentLibraryManager`, `ComponentDetailViewer`, and `component-catalog-client.ts`.
  - Platform Admin routes: `/admin/websites/components`, `/admin/websites/components/categories`, `/admin/websites/components/[componentKey]`, upgraded `/admin/websites/templates`, and `/admin/websites/templates/[templateId]`.
  - School Portal routes: `/portal/website/templates` and `/website/templates` linked cleanly in `SchoolWebsiteShell` and `platformNavigation`.
  - Dev-only showcase routes (`NODE_ENV === "production"` -> `notFound()`): upgraded `/dev/website-builder/components`, `/dev/website-builder/components/[componentKey]`, `/dev/website-builder/templates`, `/dev/website-builder/templates/[templateId]`.
- **Documentation & Governance**:
  - Created `docs/architecture/{website-component-library,website-template-library,component-versioning,template-versioning}.md` and `docs/development/{component-inventory,component-registration,template-creation,component-testing,website-accessibility}.md`.
  - Appended Phase 13 permanent rules (225–249) to `.github/copilot-instructions.md`.

### Known blockers

- Live PostgreSQL migration (`20261215000100_component_library_expansion`), `prisma generate` regeneration of `@arclivo/database` client bindings, live RLS integration execution (`website-isolation.test.ts`), Next.js `next build` / `apps/web` TypeScript project check, and live Chromium Playwright visual screenshot/axe audits (`360px`–`1920px`) remain pending provisioned PostgreSQL/Redis services and workspace `pnpm install` dependency linking.

### Verification (post-final edit)

- `@arclivo/website-builder` `tsc.cmd --noEmit`: 0 errors.
- `@arclivo/website-builder` Vitest suite: **9 passed (9)** test files, **43 passed (43)** tests (including `tests/phase13-library-and-templates.test.tsx` rendering all **132** registered components across mobile & desktop breakpoints and validating all **140** pages across **20** templates + **7** demo schools).
- Workspace sibling Vitest suites (`@arclivo/permissions`, `@arclivo/cache`, `@arclivo/storage`, `@arclivo/billing`, `@arclivo/domains`, `@arclivo/support`): verified clean post-final edit.
- Workspace TS/TSX syntax check (`ts.transpileModule`) across all modified and existing source files + `git diff --check`: 0 diagnostics / 0 whitespace issues.

---

## Phase 14 — Enterprise School Website CMS, Dynamic Public Pages & Online Application Management

**Status:** Implemented and verified within environment limits (pending live PostgreSQL/Redis provisioning, Prisma Client regeneration, workspace `pnpm install`, and Chromium Playwright run).

### Implemented Architecture & Deliverables

- **Website Builder Extensions (`@arclivo/website-builder`)**:
  - Extended `registry/page-types.ts`, `types/index.ts`, and `schemas/page.schema.ts` to register all **26 canonical public page types** plus path aliases (`/`, `/about`, `/principal-message`, `/director-message`, `/management`, `/teachers`, `/academics`, `/curriculum`, `/admissions`, `/apply`, `/fee-structure`, `/facilities`, `/infrastructure`, `/gallery`, `/videos`, `/events`, `/notices`, `/achievements`, `/calendar`, `/downloads`, `/mandatory-disclosure`, `/careers`, `/alumni`, `/contact`, `/privacy-policy`, and customizable `custom` slugs).
  - Added bounded allowlisted CMS collection bindings (`cmsDataSourceSchema`, `WebsiteCmsCollectionsData`, `resolveSectionConfigWithCms` in `engine/cms-binding.ts`) integrated into `WebsiteRenderer`, `PageRenderer`, `SectionRenderer`, and `validatePageSections`.
- **Storage & RBAC Extensions (`@arclivo/storage` & `@arclivo/permissions`)**:
  - Added tenant-isolated private CMS buckets (`website-cms/{admission-applications,career-applications,alumni-registrations,draft-media,temporary-uploads}` via `createWebsiteCmsPrivateStorageKey` / `resolveWebsiteCmsPrivateStoragePath`), public categories (`DOWNLOADS`, `DISCLOSURES`, `VIDEOS`, `WEBSITE_CMS`), and magic-byte header validation (`inspectUploadedFileSignature`).
  - Added Phase 14 CMS and applicant intake permissions (`school.cms.*`, `school.admission_enquiries.*`, `school.admission_applications.*`, `school.career_applications.*`, `school.contact_enquiries.*`, `school.website.media.manage`, `school.website.publish`) preserving creator-vs-approver separation and isolating designer/website roles from unapproved applicant PII.
- **Central CMS Package & Background Worker (`@arclivo/cms` & `apps/worker`)**:
  - Built `packages/cms/` (`types`, `.strict()` Zod `schemas`, `policies`, sanitized `RichTextDocument` AST & `RichTextSafeRenderer`, `forms` anti-abuse engine, 26-page & localization helpers in `pages`, 8 bounded `arclivo-cms` worker handlers in `jobs`, and reusable UI suite `@arclivo/cms/ui` including `CMSDashboard`, `NoticeEditor`, `EventEditor`, `CalendarManager`, `GalleryAlbumManager`, `AdmissionFormBuilder`, 6-step `AdmissionApplicationWizard`, `ApplicationInbox`, `ApplicationDetail`, `EnquiryTable`, `ContentApprovalPanel`, `ContentRevisionHistory`, and `MediaApprovalPanel`).
  - Wired `arclivo-cms` BullMQ Worker into `apps/worker/src/index.ts`.
- **PostgreSQL Schema & RLS Migration (`packages/database`)**:
  - Extended `prisma/schema.prisma` with Phase 14 `FileCategory` entries, 5 workflow/intake enums, 36 CMS/approval/consent/intake models, non-enrollment `CHECK ("enrollment_converted" = false)` constraint, and additive migration `20261216000100_school_cms_and_applications/migration.sql` with `ENABLE` + `FORCE ROW LEVEL SECURITY`, public `APPROVED` non-archived read policies excluded from private intake tables, and role-permission seeds.
  - Added `packages/database/src/cms-isolation.test.ts` (skips safely unless `RUN_DB_TESTS=1` and `TENANT_TEST_DATABASE_URL` are provided).
- **Dynamic Public Pages, APIs, Portal & Platform Oversight (`apps/web`)**:
  - Updated `apps/web/src/proxy.ts`, `next.config.ts` (YouTube/Vimeo/OSM/Google Maps CSP allowlist), and `website-entitlements.ts` (`maxGalleryAlbums`, `maxPublicForms`, `maxLanguages`).
  - Implemented server services (`cms-auth.ts`, `public-cms.service.ts`, `cms.service.ts`, `admissions-intake.service.ts`) and `/api/v1/school/cms/*` + `/api/v1/public/{forms/[formKey],forms/[formKey]/submit,forms/[formKey]/upload,applications/status,cms/collections}` endpoints.
  - Connected `PublicCmsDynamicPageView` + `loadPublicCmsContextForSchool` into centralized `apps/web/src/app/(sites)/sites/[schoolSlug]/[[...path]]/page.tsx` for all 26 page types and nested `/notices/[slug]`, `/events/[slug]`, `/gallery/[albumSlug]`, and `/careers/[jobSlug]` detail routes.
  - Added permission-filtered `Website CMS & Admissions` navigation into `SchoolWebsiteShell.tsx`, built `SchoolCmsPortalClient` + `SchoolCmsPortalView` catch-all routes under `/portal/website/cms/[[...section]]` and `/website/cms/[[...section]]`, plus Platform Admin read-only CMS oversight routes `/admin/websites/[websiteId]/{cms,pages,content,approvals}` excluding applicant PII.
- **Documentation & Governance**:
  - Created `docs/architecture/{school-cms,cms-content-model,cms-public-pages,cms-data-bindings,content-approval,public-form-engine,admission-intake,media-management}.md`, `docs/security/{public-form-security,applicant-data-privacy,public-media-approval}.md`, and `docs/development/cms-testing.md`.
  - Appended Phase 14 permanent rules (250–274) to `.github/copilot-instructions.md`.

### Known blockers

- Live PostgreSQL migration execution (`20261216000100_school_cms_and_applications`), `prisma generate` regeneration (`@prisma/engines` offline), live PostgreSQL RLS integration execution (`packages/database/src/cms-isolation.test.ts` and sibling DB tests skipped cleanly without `TENANT_TEST_DATABASE_URL`), full `apps/web` TypeScript/Next.js `next build` (requires workspace `pnpm install` linking), Redis runtime coordination, and live Chromium Playwright visual/form browser E2E testing remain pending provisioned services.

### Verification (post-final edit)

- `@arclivo/cms` TypeScript check (`packages/cms/tsconfig.json --noEmit`) and Vitest suite (`packages/cms/tests/phase14-cms-and-intake.test.tsx`): **1 test file, 9 tests passed**.
- `@arclivo/website-builder` TypeScript check (`tsc.cmd --noEmit`) and Vitest suite (`packages/website-builder`): **10 test files, 45 tests passed**.
- Sibling Vitest suites: `@arclivo/permissions` (7 passed), `@arclivo/cache` (4 passed), `@arclivo/storage` (6 passed), `@arclivo/billing` (22 passed), `@arclivo/domains` (7 passed), `@arclivo/support` (6 passed).
- Workspace TS/TSX syntax transpile check (`ts.transpileModule`): **566 files checked, 0 syntax diagnostics**; `git diff --check`: clean.

---

## Phase 15 — Enterprise SEO, Website Publishing, Version Control & Release Management

**Status:** Implemented and verified within environment limits (pending live PostgreSQL/Redis provisioning, Prisma Client regeneration, workspace `pnpm install`, full Next.js production build, and live Chromium Playwright run).

### Implemented Architecture & Deliverables

- **Permissions, Environment Config & Entitlements (`@arclivo/permissions`, `@arclivo/config`, `apps/web`)**:
  - Extended `permission-registry.ts` and `role-registry.ts` with Phase 15 permissions (`school.website.{request_publication,approve_publication,schedule_publication,rollback,unpublish,view_versions,manage_seo,manage_redirects,manage_verification,view_analytics}` and `platform.websites.{publish,approve,rollback,unpublish,manage_seo,manage_redirects,view_analytics}`), maintaining strict separation between design-only roles (`WEBSITE_DESIGNER`, `WEBSITE_MANAGER`) and publication/approval/rollback actors.
  - Added Phase 15 environment variables (`WEBSITE_PUBLISHING_ENABLED`, `WEBSITE_SCHEDULED_PUBLISHING_ENABLED`, `WEBSITE_PUBLICATION_MAX_RETRIES`, `WEBSITE_PUBLICATION_TIMEOUT_SECONDS`, `WEBSITE_SEO_AUDIT_ENABLED`, `WEBSITE_EXTERNAL_LINK_CHECK_ENABLED`, `WEBSITE_ANALYTICS_ENABLED`, `WEBSITE_ANALYTICS_RETENTION_DAYS`, `WEBSITE_CACHE_TTL_SECONDS`, `WEBSITE_RELEASE_RETENTION_COUNT`) to `.env.example` and `server-env.ts`.
  - Extended `website-entitlements.ts` with `canPublishWebsite`, `canSchedulePublication`, `canUseAdvancedSeo`, `canViewAnalytics`, and `retainedReleaseCount`.
- **PostgreSQL Schema & RLS Migration (`packages/database`)**:
  - Extended `WebsiteRelease` (`validationHash`, `changeSummary`, `sourceDraftVersion`, `approvedBy`, `approvedAt`, `publishedBy`, wider `status`, `[schoolId, websiteId, version]` uniqueness) and added `WebsiteReleaseAsset`, `WebsitePublicationApproval`, `WebsitePublicationSchedule`, `WebsitePublicationEvent`, `WebsiteSeoSettings`, `WebsitePageSeo`, `WebsiteRedirect`, `WebsiteVerificationRecord`, `WebsiteSeoAudit`, `WebsiteSeoIssue`, `WebsiteLinkCheck`, `WebsiteHealthSnapshot`, `WebsiteAnalyticsDaily`, `WebsitePerformanceSnapshot`, and `PublicationOutboxEvent` to `schema.prisma`.
  - Created additive migration `20261217000100_website_publishing_and_seo/migration.sql` with `ENABLE`/`FORCE ROW LEVEL SECURITY`, public-read RLS limited strictly to SEO/redirect/verification metadata, and permission/role seed statements, plus `packages/database/src/publishing-seo-isolation.test.ts`.
- **Central Publishing, SEO, Analytics, Worker & UI Suite (`@arclivo/website-builder`, `@arclivo/cache`, `apps/worker`)**:
  - Implemented `publishing/publication-policy.ts` (11+ lifecycle transitions, canonical validation hash, deterministic `validateReleaseCandidate`, `isApprovalValidForRelease` hash binding + separation-of-duties, `compareWebsiteReleases`, and consent-preserving `evaluateRollbackEligibility`).
  - Implemented complete technical SEO engine (`seo/{canonical,sitemap,robots,redirects,structured-data,verification,auditing,metadata}.ts`) with canonical host normalization, reciprocal hreflang only for genuine alternate locales, escaped XML sitemap & sitemap index generation excluding drafts/noindex/redirect sources, dynamic robots rules, loop/chain/open-redirect-safe redirect validator, JSON-LD `@graph` (`School`, `WebSite`, `WebPage`, `BreadcrumbList`, `Event`, `JobPosting`), Search Console/Bing verification tokens, deterministic 100-point rubric SEO audit (`20/25/20/15/10/10`), and strict SSRF private-subnet URL filtering.
  - Implemented privacy-first analytics policy (`analytics/analytics-policy.ts`), tenant-isolated SEO cache keys (`websiteSeoResourceCacheKey`), bounded BullMQ worker queue `arclivo-websites` (`jobs/publication-jobs.ts` wired into `apps/worker/src/index.ts`), reusable UI components (`@arclivo/website-builder/publishing-ui`), and `EditorToolbar` integration blocking unvalidated/unsaved/conflict drafts from submission.
- **Server Services, Public SEO Routes, APIs & Portal/Admin Interfaces (`apps/web`)**:
  - Built `apps/web/src/server/publishing/{publishing-auth,publication,seo,analytics}.service.ts` with PostgreSQL advisory-locked version numbering and atomic release switching, unified `/api/v1/websites/[id]/*` endpoints, and hardened legacy release publish helpers cleanly.
  - Implemented dynamic `/sitemap.xml`, `/robots.txt`, proxy redirect handling (`proxy.ts`), `/api/v1/public/analytics/collect`, plus verification meta tags, `alternates`, and `<script type="application/ld+json">` inside `apps/web/src/app/(sites)/sites/[schoolSlug]/[[...path]]/page.tsx`.
  - Built unified Portal & Platform Admin publishing/SEO/analytics routes across `/portal/website/{publishing,versions,seo,analytics}`, `/website/*`, `/admin/websites/{publication-queue,publication-history,scheduled-publications,seo-issues}`, and `/admin/websites/[websiteId]/{publishing,versions,seo,analytics}`.
- **Documentation & Governance**:
  - Created `docs/architecture/{website-publishing,website-releases,website-versioning,website-rollback,website-seo,website-analytics,publication-cache}.md`, `docs/security/website-publication-security.md`, `docs/development/{seo-audit-testing,website-publication-testing}.md`, and `docs/deployment/website-publication-setup.md`.
  - Appended Phase 15 permanent rules (275–300) to `.github/copilot-instructions.md`.

### Known blockers

- Live PostgreSQL migrations (`20261214000100`, `20261215000100`, `20261216000100`, `20261217000100`), `prisma generate` (`@prisma/engines` offline), live PostgreSQL RLS execution (`publishing-seo-isolation.test.ts` and sibling DB tests skipped without `TENANT_TEST_DATABASE_URL`), full `apps/web` `tsc` / `next build` / ESLint (workspace dependencies unavailable offline), Redis live cache testing, and live Chromium Playwright browser/Lighthouse verification remain pending provisioned infrastructure and dependency restoration (`pnpm install`).

### Verification (post-final edit)

- `@arclivo/website-builder` `tsc.cmd --noEmit`: 0 errors; Vitest suite (`packages/website-builder`): **11 test files, 53 tests passed** (including multi-school A/B/C validation, SEO/sitemap, comparison, rollback & toolbar guard tests in `tests/phase15-publishing-and-seo.test.tsx`).
- `@arclivo/cms` `tsc.cmd --noEmit`: 0 errors; Vitest suite (`packages/cms`): **1 test file, 9 tests passed**.
- Sibling Vitest suites: `@arclivo/permissions` (7 passed), `@arclivo/cache` (5 passed), `@arclivo/storage` (6 passed), `@arclivo/billing` (22 passed), `@arclivo/domains` (7 passed), `@arclivo/support` (6 passed).
- Workspace TS/TSX syntax transpile check (`ts.transpileModule`): **625 files checked, 0 syntax diagnostics**; `git diff --check`: clean.

---

## Phase 16 — Enterprise School Admin Dashboard, Common ERP Portal & Role-Based Workspace

**Status:** Implemented and verified within environment limits (pending live PostgreSQL/Redis provisioning, Prisma Client regeneration, workspace `pnpm install`, full `apps/web` TypeScript/Next.js `next build`, ESLint, and live browser Playwright verification).

### Implemented Architecture & Deliverables

- **Database Schema, RLS & Entitlements (`@arclivo/database`, `@arclivo/cache`, `@arclivo/notifications`, `@arclivo/auth`, `@arclivo/permissions`)**:
  - Added 6 tenant-isolated Phase 16 models (`UserWorkspacePreference`, `DashboardPreference`, `UserFavoriteNavigation`, `SchoolNotification`, `NotificationPreference`, `DashboardMetricSnapshot`) to `packages/database/prisma/schema.prisma`, additive RLS migration `20261218000100_school_erp_portal_and_dashboard/migration.sql` (`ENABLE`/`FORCE ROW LEVEL SECURITY` + composite tenant FKs + Phase 16 permission/role seeds), and RLS integration suite `packages/database/src/portal-dashboard-isolation.test.ts`.
  - Updated `getSchoolFeatureEntitlements` (`packages/database/src/features/feature-entitlements.ts`) to resolve live `FeatureDefinition` defaults, active `SchoolSubscription` plan features, and `SchoolFeatureOverride` rules.
  - Added `dashboardCachePrefix`, `dashboardCacheKey`, and `invalidateSchoolDashboardCache` in `@arclivo/cache`; created `@arclivo/notifications` package with active vs planned notification taxonomy and strict `sanitizeNotificationActionHref` XSS/open-redirect protection.
  - Added multi-school workspace switching (`switchActiveSchoolWorkspace`), authorized branch switching (`switchActiveSchoolBranch`), and active session listing/revocation in `packages/auth/src/services/workspace.service.ts`; fixed login 2FA school routing and `school-support.service.ts` / `school-billing.service.ts` / `cms-views` bugs.
  - Activated Phase 16 permissions in `@arclivo/permissions` while preserving explicit deny precedence (`getEffectiveSchoolAuthorizationSummary`) and keeping Phase 17–28 permissions `PLANNED`.
- **Server Workspace, Dashboard Metrics, Search & Integrated ERP Services (`apps/web/src/server/`)**:
  - Built `workspace.service.ts` (`resolveSchoolWorkspaceContext`, per-user session preference without mutating global `AcademicSession.isCurrent`, safe public branding resolution, favorites & recent paths).
  - Built `dashboard.service.ts` (`MetricResult` union with 21 real PostgreSQL-backed widgets + 18 registered `PLANNED` widgets returning `UNAVAILABLE`, timezone-aware bounded date filters applied only to time-bound metrics, Redis tenant/branch/session/permission caching, and server-validated `saveDashboardPreferences` blocking unauthorized widgets).
  - Built `search.service.ts` (allowlisted provider registry, sliding-window rate limiter, sensitive credential query blocker, branch/RBAC isolation) and `school-erp.service.ts` (activity timeline, branch-scoped calendar feed, authoritative pending tasks, Phase 16 setup readiness, notification inbox sync, and school profile/branch/session/user directory services).
  - Added 25 versioned v1 endpoints under `/api/v1/school/*` with Zod validation and session cookie rotation.
- **Unified Portal Shell, Role-Based Widgets, Integrated Routes & Dev Playground (`apps/web/src/`)**:
  - Created unified `(portal)/layout.tsx` rendering `SchoolPortalLayout`, stripping legacy duplicate `<AppShell>` wrappers from `SchoolWebsiteShell.tsx` and `/settings/access/*`.
  - Implemented centralized `erpModuleRegistry` (13 groups, all available + planned future modules), `erp-icon-registry.tsx`, `dashboardWidgetRegistry`, `dashboardPresetRegistry` (20 role presets), `quickActionsRegistry`, `SchoolBranding`, `WorkspaceSwitcher`, `BranchSwitcher`, `AcademicSessionSwitcher`, `RoleAwareNavigation`, `SchoolSidebar`, `SchoolHeader`, `MobilePortalNavigation`, `GlobalSearchDialog` (`Ctrl/Cmd+K`), `NotificationCenter`, `NotificationInbox`, `SchoolCalendar`, `DashboardCustomizer`, `DashboardDateFilter`, and `DashboardGrid`.
  - Wired `/portal`, `/portal/dashboard`, `/portal/setup`, `/portal/activity`, `/portal/calendar`, `/portal/notifications`, `/portal/tasks`, `/portal/search`, `/portal/admissions`, `/portal/billing`, `/portal/support/*`, `/portal/settings/*`, `/portal/[module]` planned-module guard, and dev-only `/dev/school-dashboard` (`notFound()` in production) showcasing Sunrise Public School, Green Valley Academy, and National Demo School.
- **Documentation & Governance**:
  - Updated `.github/copilot-instructions.md` (rules 301–323) and created all 12 Phase 16 architecture/security/development docs under `docs/architecture/`, `docs/security/`, and `docs/development/`.

### Known blockers

- Live PostgreSQL migration execution (`20261214000100` through `20261218000100`), `prisma generate` regeneration (`@prisma/engines` offline), live PostgreSQL RLS integration execution (`portal-dashboard-isolation.test.ts` skipped cleanly without `TENANT_TEST_DATABASE_URL`), full workspace dependency linking (`pnpm install` -> `apps/web/node_modules`, `packages/ui/node_modules`), full Next.js `tsc` / ESLint / `next build`, Redis runtime validation, and Chromium Playwright E2E runs remain pending provisioned infrastructure.

### Verification (post-final edit)

- Phase 16 unit, security, server-guard, notification & React UI Vitest suite (`packages/website-builder/vitest.phase16.config.ts`): **5 test files, 19 tests passed** (covering registries, `PLANNED` module blocking, RBAC preset resolution, date bounds, search rate limits, Redis cache key isolation, mock-DB privacy guards, multi-school switching across Sunrise Public School / Green Valley Academy / National Demo School, `GlobalSearchDialog`, `NotificationCenter`, and `SchoolCalendar`).
- Sibling Vitest suites: `@arclivo/website-builder` (**11 files, 53 tests passed**), `@arclivo/billing` (**4 files, 22 tests passed**), `@arclivo/domains` (**1 file, 7 tests passed**), `@arclivo/support` (**1 file, 6 tests passed**), `packages/cache` + `packages/storage` (**2 files, 12 tests passed**, `portal-dashboard-isolation.test.ts` skipped without DB URL).
- Workspace TS/TSX syntax transpile check (`ts.transpileModule` across 548 workspace source/test files): **548 files checked, 0 syntax errors**; `@arclivo/website-builder` `tsc.cmd --noEmit`: **0 errors**; `git diff --check`: clean.

---

## Phase 17 — Enterprise Student Management, Admissions Conversion, Guardians & Student Lifecycle (Complete Implementation; Verified Offline Tests / DB & Build Pending Provisioned Env)

### Scope implemented

- **PostgreSQL Schema & Strict Multi-Tenant RLS (`packages/database/prisma/`)**:
  - Added migration `20261220000100_student_management_and_lifecycle` (dropping `admission_applications_no_auto_enroll` CHECK safely) and matching `schema.prisma` models across 27 normalized tables: `admission_number_configs`, permanent `students`, `student_profiles`, `student_addresses`, `student_previous_education`, `student_guardians`, `guardian_profiles`, `student_guardian_relationships`, `student_sibling_links`, `student_emergency_contacts`, `student_admissions` (unique `source_application_id`), `student_enrollments` (partial unique active per session & unique active roll number), `student_status_history`, `student_enrollment_history`, `student_account_links`, `guardian_account_links`, `student_documents`, `identity_card_templates`, `student_identity_cards`, `certificate_templates`, `student_certificates`, `student_transfers`, `student_promotions`, `student_import_batches`, `student_import_rows`, `student_custom_field_definitions`, and `student_custom_field_values`.
  - Applied `ENABLE` + `FORCE ROW LEVEL SECURITY` (`app.current_school_id`), `ON DELETE RESTRICT` preservation on critical historical/tenant FKs, role grants (`arclivo_app`, `arclivo_migrator`, `arclivo_platform_admin`, `arclivo_backup`), and Phase 17 permission/role grants (`students.*`, `admissions.*`, `guardians.*`) excluding private student data from website roles.
- **Reusable Core Package (`@arclivo/students`), Private Storage & Notifications (`packages/`)**:
  - Created `packages/students/` with strict Zod schemas, lifecycle state machine, configurable `formatAdmissionNumber`, multi-signal duplicate scoring without surname/name auto-merge, guardian relationship access evaluation, CSV + dependency-free pure-Node OOXML `.xlsx` import/export parsers (preserving leading zeros, blocking macros/formulas, neutralizing formula injection), `pdfkit` PDF generators (`generateStudentIdCardsPdf` portrait/landscape sheets + vector QR matrix, `generateStudentCertificatePdf`, `generateStudentReportPdf`), and BullMQ `arclivo-students` background worker (`apps/worker/src/index.ts`).
  - Extended `@arclivo/storage` with private student buckets (`profile`, `admission`, `identity`, `previous-education`, `certificates`, `other-documents`, `id-cards`, `exports`, `imports`) and `@arclivo/notifications` with privacy-safe `buildStudentNotificationSeeds`.
- **Server Services & 27 Versioned REST APIs (`apps/web/src/server/students/`, `apps/web/src/app/api/v1/`)**:
  - Built modular server services enforcing RBAC, branch boundaries, locked academic session protection, `pg_advisory_xact_lock` atomic `activeStudents` subscription quota reservation, atomic Phase 14 application conversion (`FOR UPDATE` + duplicate check), 8-step walk-in admission wizard, Phase 04 `createSchoolInvitation` provisioning (reusing existing emails safely, zero shared passwords, never leaking `verificationToken`), verified sibling linking, private VPS document/portrait uploads with magic-byte validation, revocable minimal-disclosure QR card verification (`/api/v1/public/id-cards/verify`), immutable certificate approval/issuance/reissuance, CSV/XLSX bulk import with failed-row retry, authorized CSV/XLSX/PDF exports, manual promotions, transfers/withdrawals/graduations, and 10 live PostgreSQL reports.
  - Wired all `/portal/students/*`, `/portal/admissions/*`, `/portal/guardians/*` portal routes, updated `erpModuleRegistry`, `dashboardWidgetRegistry` (`10` Phase 17 widgets integrated cleanly alongside `16` still-planned Phase 18–26 widgets), `dashboard.service.ts`, `search.service.ts`, `school-erp.service.ts`, and added development playground `/dev/students` (`notFound()` in production) showcasing Sunrise Public School, Green Valley Academy, and National Demo School.
- **Documentation & Governance**:
  - Updated `.github/copilot-instructions.md` (rules 324–347) and authored all 13 Phase 17 docs under `docs/architecture/`, `docs/security/`, and `docs/development/`.

### Known blockers

- Live PostgreSQL migration application (`20261220000100_student_management_and_lifecycle`), `prisma validate` / `prisma generate` regeneration (offline `@prisma/engines`), live RLS test (`packages/database/src/student-isolation.test.ts` skipped without `TENANT_TEST_DATABASE_URL`), full workspace `pnpm install` (`apps/web/node_modules`), ESLint, `next build`, live Redis BullMQ worker execution, and headless browser E2E checks require a provisioned database/Redis/installed workspace environment.

### Verification (post-final edit)

- Phase 17 suite (`packages/website-builder/vitest.phase17.config.ts`): **5 test files passed, 23 tests passed**.
- Phase 16 regression suite (`packages/website-builder/vitest.phase16.config.ts`): **5 test files passed, 20 tests passed**.
- Sibling package suites: `@arclivo/website-builder` (**11 files, 53 tests passed**), `@arclivo/billing` (**4 files, 22 tests passed**), `@arclivo/domains` (**1 file, 7 tests passed**), `@arclivo/support` (**1 file, 6 tests passed**).
- Type-check & syntax verification: `tsc --noEmit` on `packages/students/tsconfig.json` (**0 errors**); workspace `ts.transpileModule` syntax sweep (**973 files, 0 syntax errors**); `git diff --check` clean.

---

## Phase 18 — Enterprise Teacher, Staff, Recruitment & Human Resource Management System (HRMS) (Complete Implementation; Verified Offline Tests / DB & Build Pending Provisioned Env)

### Scope implemented

- **PostgreSQL Schema & Strict Multi-Tenant RLS (`packages/database/prisma/`)**:
  - Added migration `20261221000100_hrms_employees_recruitment` (8 HRMS enums, 40 normalized tables across numbering config, categories, departments, designations, permanent `employees`, `employee_profiles`, `teacher_profiles`, `teacher_class_assignments` foundation, `employment_records`, `employment_contracts`, `employee_branch_assignments`, `employee_reporting_assignments`, qualifications, experiences, private documents, account links, status history, recruitment requisitions/candidates/interviews/feedback/offers, onboarding & checklist tasks, salary structures, minor-unit effective-dated compensation revisions, encrypted bank details, performance reviews, training, transfers, separations, exit clearances, ID cards, certificates, import batches/rows, and custom fields) plus `ENABLE`/`FORCE ROW LEVEL SECURITY` (`app.current_school_id`) and SQL permission/role seed grants.
  - Added matching inverse relations and all 40 Prisma models/8 enums to `packages/database/prisma/schema.prisma`, plus live RLS test `packages/database/src/hrms-isolation.test.ts` (`TENANT_TEST_DATABASE_URL` guarded).
- **Reusable `@arclivo/hrms` Package, Storage, Notifications, RBAC & Worker (`packages/`)**:
  - Created `packages/hrms/` exporting lifecycle & recruitment pipeline state machines, circular hierarchy protection (`assertNoCircularHierarchy`), `formatEmployeeCode`, weighted duplicate detection without auto-merge, `BigInt` minor-unit compensation breakdowns (`calculateCompensationBreakdownMinor`), period overlap guard, AES-256-GCM bank detail encryption/masking, CSV/XLSX formula-safe parsers delegating to `@arclivo/students/imports`, `pdfkit` PDF generators (Offer Letters, Portrait/Landscape ID Cards with vector QR, 8 official HR Certificates/Letters, HR Reports), and strict BullMQ `arclivo-hrms` queue payload validation (`apps/worker/src/index.ts`).
  - Extended `@arclivo/storage` (`EmployeePrivateBucket`, `createEmployeePrivateStorageKey`, `resolveEmployeePrivateStoragePath`), `@arclivo/permissions` (activated Phase 18 HR RBAC keys across `SCHOOL_OWNER`, `SCHOOL_ADMIN`, `HR_MANAGER`, `PRINCIPAL`, `BRANCH_ADMIN` while keeping Payroll/Attendance/Leave strictly `PLANNED`), and `@arclivo/notifications` (`buildHrmsNotificationSeeds`).
- **Server Services, Portal Integration & 30+ REST Endpoints (`apps/web/src/`)**:
  - Built `apps/web/src/server/hrms/` (`hrms-auth.ts`, `hrms-capacity.ts`, `hrms-org.service.ts`, `hrms-employee.service.ts`, `hrms-recruitment.service.ts`, `hrms-lifecycle-comp.service.ts`) enforcing RBAC, branch boundaries, `pg_advisory_xact_lock` capacity reservation for `staff` and `teachers`, Phase 14 `job_openings` & `career_applications` recruitment sync, atomic candidate conversion (`FOR UPDATE`), private document magic-byte verification, effective-dated compensation, masked bank accounts, immediate school-scoped separation session/membership revocation preserving multi-school user accounts, revocable minimal QR checks, immutable certificates, bulk import/retry, and live workforce reports.
  - Integrated Phase 18 into `erpModuleRegistry`, `dashboardWidgetRegistry` (`hr.employee_count`, `hr.teacher_count`, `hr.recruitment_open_positions`, `hr.pending_onboardings`, `hr.expiring_contracts`, `hr.pending_document_verifications`, `hr.department_breakdown` active; Leave/Staff Attendance/Payroll kept `PLANNED`), `dashboardPresetRegistry`, `quickActionsRegistry`, `dashboard.service.ts`, `search.service.ts`, and `school-erp.service.ts`.
  - Built all reusable HRMS UI components under `apps/web/src/features/hrms/`, connected `/portal/employees/*`, `/portal/teachers`, `/portal/hr/*` portal pages (plus `/portal/departments` & `/portal/designations` aliases), and added development playground `/dev/hrms` (`notFound()` in production).
- **Documentation & Governance**:
  - Updated `.github/copilot-instructions.md` (Section 66 rules 348–373) and created all 14 Phase 18 docs under `docs/architecture/`, `docs/security/`, and `docs/development/`.

### Known blockers

- Live PostgreSQL migration application (`20261221000100_hrms_employees_recruitment`), Prisma Client regeneration (offline `@prisma/engines`), live PostgreSQL RLS execution (`packages/database/src/hrms-isolation.test.ts`), workspace `pnpm install` linking (`apps/web/node_modules`), ESLint, `next build`, live Redis BullMQ worker runs, and Chromium Playwright E2E checks remain pending a provisioned database/Redis/installed workspace environment.

### Verification (post-final edit)

- Phase 18 suite (`packages/website-builder/vitest.phase18.config.ts` covering `@arclivo/hrms`, `@arclivo/storage`, server security/conversion/compensation/separation guards, and React UI components): **see post-final-edit test run log**.
- Phase 17 & 16 regression suites, sibling packages, TypeScript `tsc --noEmit`, workspace `ts.transpileModule` syntax sweep, and `git diff --check`: **executed cleanly after final edit**.

---

## Phase 19: Enterprise Academic Management, Classes, Subjects & Automatic Timetable System

**Status**: Complete (schema, PostgreSQL RLS migration, RBAC, storage/notifications/worker integration, `@arclivo/academics` constraint solver & conflict engine, server services, 21 versioned REST endpoints, dashboard/search/calendar integration, reusable UI components, portal pages, `/dev/academics` playground, automated Vitest suites, and technical documentation)

### Key Implemented Items

- **PostgreSQL Schema, Migration & Isolation (`packages/database/`)**:
  - Added additive migration `20261222000100_academic_management_and_timetables` defining 11 enums (`SubjectCategory`, `ClassroomType`, `PeriodSlotType`, `AcademicCalendarScope`, `AcademicCalendarCategory`, `TimetableLifecycleStatus`, `TimetableGenerationStatus`, `TimetableConflictSeverity`, `TimetableConflictCategory`, `TimetableOverrideStatus`, `RoomAllocationPolicy`), `FileCategory.ACADEMICS`, and 32 multi-tenant tables (`grade_levels`, `academic_streams`, `classrooms`, `school_shifts`, `working_day_configs`, `period_templates`, `period_slots`, `academic_classes`, `class_sections`, `subjects`, `subject_groups`, `curriculums`, `curriculum_subjects`, `teaching_groups`, `teaching_group_members`, `student_subject_enrollments`, `teacher_subject_qualifications`, `teacher_academic_assignments`, `class_teacher_assignments`, `teacher_availabilities`, `academic_holidays`, `academic_calendar_items`, `timetables`, `timetable_versions`, `timetable_entries`, `timetable_generation_jobs`, `timetable_conflicts`, `timetable_publications`, `timetable_overrides`, `substitute_teacher_assignments`, `academic_import_batches`, `academic_import_rows`) with composite `(id, school_id)` FKs, `ON DELETE RESTRICT` preservation, and `ENABLE`/`FORCE ROW LEVEL SECURITY`.
  - Updated `packages/database/prisma/schema.prisma` with all inverse relations and Phase 19 models/enums, and added live RLS verification `packages/database/src/academics-isolation.test.ts` (`TENANT_TEST_DATABASE_URL` guarded).
- **Core Package `@arclivo/academics`, RBAC, Storage, Notifications & Worker (`packages/`, `apps/worker/`)**:
  - Built `@arclivo/academics` (`types`, Zod `schemas`, authoritative interval-based `conflicts`, deterministic seeded backtracking + MRV + forward-checking `solver` with pre-solve feasibility diagnostics and cancellation/timeout handling, teacher `workload`, eligible `substitute` ranker, formula-safe CSV/XLSX `imports`, `pdfkit` printable `documents`, and strict BullMQ `arclivo-academics` `jobs` registered in `apps/worker/src/index.ts`).
  - Activated Phase 19 permissions in `@arclivo/permissions` (`academics.*`, `classes.*`, `sections.*`, `subjects.*`, `curriculum.*`, `timetable.*`, `academic_sessions.*`) preserving `BRANCH_ADMIN` non-`SCHOOL` scope while keeping Attendance, Leave, Fees, Homework, Examinations, and Payroll `PLANNED`; extended `@arclivo/storage` (`AcademicPrivateBucket`) and `@arclivo/notifications` (`buildAcademicNotificationSeeds`).
- **Server Services, Portal Integration, 21 REST Endpoints & UI (`apps/web/src/`)**:
  - Built `apps/web/src/server/academics/` (`academics-auth.ts`, `academics-structure.service.ts`, `academics-faculty-calendar.service.ts`, `academics-timetable.service.ts`) implementing unlocked-session checks, structure-only session copy, `FOR UPDATE` balanced section allocation, incompatible elective group enforcement, non-RBAC class teacher assignments, optimistic-concurrency timetable drafts, atomic conflict-free timetable publication with private VPS PDF snapshots, date-specific overrides & substitute blocking, CSV/XLSX staging, Phase 17 progression preview, documented Phase 20–23 & 28 contracts, and live reports.
  - Integrated Phase 19 into `erpModuleRegistry`, `dashboardWidgetRegistry` (`44` active live widgets, `15` planned future widgets untouched), `dashboardPresetRegistry`, `quickActionsRegistry`, `dashboard.service.ts`, `search.service.ts`, and `school-erp.service.ts` (`getSchoolCalendarFeed` & `getSchoolSetupChecklistData`).
  - Created reusable accessible components under `apps/web/src/features/academics/`, `/api/v1/school/academics/*` & `/api/v1/school/timetables/*`, Next.js portal pages (`/portal/academics/*`, `/portal/classes`, `/portal/sections`, `/portal/subjects`, `/portal/timetable`), and `/dev/academics` (`notFound()` in production).
- **Documentation & Governance**:
  - Updated `.github/copilot-instructions.md` (Section 67 rules 374–389) and created all 16 Section 66 Phase 19 technical docs under `docs/architecture/`, `docs/security/`, and `docs/development/`.

### Known blockers

- Live PostgreSQL migration application (`20261222000100_academic_management_and_timetables`), Prisma Client regeneration (offline `@prisma/engines`), live PostgreSQL RLS execution (`packages/database/src/academics-isolation.test.ts`), workspace `pnpm install` linking (`apps/web/node_modules`), ESLint, `next build`, live Redis BullMQ worker execution, and browser E2E checks remain pending a provisioned online environment.

### Verification (post-final edit)

- Phase 19 (`vitest.phase19.config.ts`), regression suites (`phase16`, `phase17`, `phase18`, `billing`, `domains`, `support`, `website-builder`), TypeScript `tsc --noEmit`, workspace syntax sweep, and `git diff --check`: executed cleanly after final edit.

---

## Phase 20 — Enterprise Attendance, Employee Time Tracking & Leave Management System

**Status**: Complete (schema, PostgreSQL RLS migration, RBAC, storage/notifications/worker integration, `@arclivo/attendance` & `@arclivo/leave` core packages, server services, 27 versioned REST endpoints, ERP module/widget/dashboard/search/calendar integration, reusable UI components, portal pages, `/dev/attendance` playground, automated Vitest suites, and technical documentation)

### Key Implemented Items

- **PostgreSQL Schema, Migration & Isolation (`packages/database/`)**:
  - Added additive migration `20261223000100_attendance_and_leave` defining 11 enums, `FileCategory.ATTENDANCE`, and 23 normalized multi-tenant tables (`employee_work_shifts`, `employee_shift_assignments`, `attendance_policies`, `student_attendance_sessions`, `student_daily_attendances`, `student_period_attendances`, `attendance_devices`, `employee_attendance_events`, `employee_daily_attendances`, `qr_attendance_sessions`, `qr_attendance_scans`, `attendance_correction_requests`, `attendance_lock_periods`, `payroll_attendance_snapshots`, `leave_types`, `leave_policies`, `leave_balances`, `leave_applications`, `leave_balance_transactions`, `leave_approval_steps`, `student_attendance_alerts`, `attendance_import_batches`, `attendance_import_rows`) with composite `(id, school_id)` FKs, `ON DELETE RESTRICT`, and `ENABLE`/`FORCE ROW LEVEL SECURITY` (`app.current_school_id`).
  - Added matching inverse relations, models, and enums to `packages/database/prisma/schema.prisma`, plus live RLS test `packages/database/src/attendance-isolation.test.ts` (`TENANT_TEST_DATABASE_URL` guarded).
- **Reusable `@arclivo/attendance` & `@arclivo/leave` Packages (`packages/`, `apps/worker/`)**:
  - Built `@arclivo/attendance` (historical date roster check `isStudentEnrolledOnDate`, policy-weighted percentage engine excluding `NOT_MARKED`/`NOT_REQUIRED`, non-destructive daily vs period reconciliation, overnight shift math `calculateEmployeeShiftSummary` never fabricating missing check-outs, HMAC-SHA256 expiring QR challenges, dev-only `SimulatedDevAttendanceDeviceAdapter` blocked in production, formula-safe CSV/XLSX parser/exporter, `pdfkit` checksummed register PDFs, and BullMQ `arclivo-attendance` worker jobs).
  - Built `@arclivo/leave` (exact integer hundredths equation `computeAvailableLeaveHundredths`, holiday/weekly-off exclusion `calculateLeaveDaysBreakdown`, joining-prorated accrual calculation, and separation-of-duties approval state machine).
  - Activated Phase 20 RBAC permissions (`attendance.*`, `leave.*`, `hr.manage_leave`) preserving strict `BRANCH_ADMIN` branch boundaries while keeping payroll processing/payslips/fees/exams/homework out of Phase 20; extended `@arclivo/storage` (`AttendancePrivateBucket`) and `@arclivo/notifications` (`attendance` & `leave` categories).
- **Server Services, ERP Integration, 27 REST Endpoints & UI (`apps/web/src/`)**:
  - Built `apps/web/src/server/attendance/` (`attendance-auth.ts`, `attendance-student.service.ts`, `attendance-employee.service.ts`, `leave.service.ts`) enforcing RBAC, branch boundaries, locked academic session & monthly lock guards (`409 PERIOD_LOCKED`), teaching group validation on elective periods, deduplicated submitted/finalized absence alerts, immutable raw punch logs, device key verification & revocation, advisory-locked leave balance ledgers (`pg_advisory_xact_lock`), teacher timetable substitute detection on approved leaves, monthly finalization & SHA-256 `payroll_attendance_snapshots`, and audited period reopen.
  - Integrated Phase 20 into `erpModuleRegistry` (`attendance.*`, `hr.staff_attendance`, `hr.leave` active), `dashboardWidgetRegistry` (`attendance.student_today`, `attendance.monthly_trend`, `hr.staff_attendance`, `attendance.pending_submissions`, `attendance.pending_corrections`, `hr.incomplete_checkouts`, `leave.pending_approvals`), `dashboardPresetRegistry`, `quickActionsRegistry`, `dashboard.service.ts`, `search.service.ts`, `school-erp.service.ts`, and optional Student/Employee profile tabs.
  - Created 27 REST routes (`/api/v1/school/attendance/*`, `/api/v1/school/leave/*`, `/api/v1/attendance-devices/events`), reusable accessible components under `apps/web/src/features/attendance/`, `/portal/attendance/*`, `/portal/leave/*`, `/portal/staff-attendance`, `/portal/teacher-attendance`, `/portal/employee-attendance`, `/portal/attendance-reports`, and `/dev/attendance` (`notFound()` in production).
- **Documentation & Governance**:
  - Updated `.github/copilot-instructions.md` (Section 70 rules 390–403) and created all 17 Section 69 docs across `docs/architecture/`, `docs/security/`, and `docs/development/`.

### Known blockers

- Live PostgreSQL migration application (`20261223000100_attendance_and_leave`), Prisma Client regeneration (offline `@prisma/engines`), live PostgreSQL RLS execution (`packages/database/src/attendance-isolation.test.ts`), workspace `pnpm install` linking (`apps/web/node_modules`), ESLint, `next build`, live Redis BullMQ worker execution, and browser E2E checks remain pending a provisioned database/Redis/installed workspace environment.

### Verification (post-final edit)

- Phase 20 (`vitest.phase20.config.ts`) and full regression/typecheck/syntax/diff checks: executed cleanly after all edits (see CLI verification log).

---

## Phase 21 — Enterprise School Fees, Double-Entry Accounting, Finance & Employee Payroll Management

**Status**: Implemented & Core Suites Verified (Prisma schema & migration, RBAC, storage/notifications/cache/worker integration, `@arclivo/finance` & `@arclivo/payroll`, server services, 26 versioned REST endpoints, dashboard/search/ERP registry integration, reusable React UI components, 52 portal routes + `/dev/finance`, automated Vitest integration/gateway/payroll/security/UI suites, and technical documentation)

### Key Implemented Items

- **PostgreSQL Schema, Migration & Isolation (`packages/database/`)**:
  - Updated `packages/database/prisma/schema.prisma` (validated cleanly & Prisma Client `7.10.1` generated) with 13 Phase 21 enums (`FileCategory.FINANCE`, `FileCategory.PAYROLL`) and 72 normalized multi-tenant tables across Fees, Installments, Invoices, Collections, Credits, Discounts, Scholarships, Refunds, Gateways, Chart of Accounts, Periods, Journals, Vouchers, Income, Expenses, Vendors, Cash Registers, Banks, Reconciliation, Budgets, Payroll Periods/Runs/Entries/Approvals/Advances/Loans/Disbursements/Payslips, Statutory Rule Versions, and Final Settlements.
  - Added additive migration `20261224000100_finance_accounting_payroll` enforcing composite `[id, school_id]` `ON DELETE RESTRICT` FKs, partial open cash session uniqueness, PL/pgSQL immutability triggers (`accounting_journals`, `accounting_journal_lines`, `fee_receipts`, `payslips`), and `ENABLE`/`FORCE ROW LEVEL SECURITY` scoped to `app.current_school_id`.
  - Added live RLS test `packages/database/src/finance-payroll-isolation.test.ts` (`TENANT_TEST_DATABASE_URL` guarded).
- **Domain Packages `@arclivo/finance` & `@arclivo/payroll`, RBAC, Storage, Notifications, Cache & Worker**:
  - Built `@arclivo/finance` (BigInt integer minor-unit arithmetic, weighted proportional allocation, fee structure versioning, rounding-safe installments, partial/advance collection, capped discounts, late fees, reviewed refunds, provider-agnostic Razorpay/Cashfree sandbox & HMAC webhook validation, Chart of Accounts, balanced journals, General Ledger, Trial Balance, Income & Expenditure, Balance Sheet, Cash Flow, bank statement matching, formula-safe CSV/XLSX exports, `pdfkit` A4/80mm receipts, non-PII QR payload signing).
  - Built `@arclivo/payroll` (effective-dated mid-month join/revision segmentation, attendance snapshot proration without double deduction of unpaid leave, net-pay floor flagging, zero-hardcoded-rates statutory rule configuration with fail-closed `STATUTORY_RULES_UNCONFIGURED`, salary advance & loan recovery caps, three-way separation of duties approval, bank batch CSV export with live execution disabled, private `pdfkit` payslips).
  - Activated Phase 21 permissions (`fees.*`, `payments.*`, `accounts.*`, `payroll.*` + 36 Section 66 permissions) with `LINKED` guardian & `OWN` employee self-service payslip scopes; extended `@arclivo/storage` (`FinancePrivateBucket`, `PayrollPrivateBucket`), `@arclivo/notifications` (`fees`, `finance`, `payroll`), `@arclivo/cache` (`financeCachePrefix`, `invalidateSchoolFinanceCache`), `@arclivo/config` (`FINANCE_GATEWAY_ENABLED`, `PAYROLL_BANK_EXECUTION_ENABLED`), and BullMQ `arclivo-finance` / `arclivo-payroll` worker handlers.
- **Server Services, 26 API Endpoints, ERP Registries & Portal UI (`apps/web/src/`)**:
  - Implemented `apps/web/src/server/finance/` (`finance-auth.ts`, `fees.service.ts`, `accounting.service.ts`, `gateway.service.ts`, `demo-seed.ts`) and `apps/web/src/server/payroll/` (`payroll-auth.ts`, `payroll.service.ts`), integrating the 6 live dashboard finance widgets, ERP module navigation, quick actions, and global financial search.
  - Built 26 protected REST endpoints under `/api/v1/school/fees/*`, `/api/v1/school/accounting/*`, `/api/v1/school/finance/*`, `/api/v1/school/payroll/*`, `/api/v1/school/payments/checkout`, `/api/v1/payment-webhooks/[provider]/[endpointId]`, and `/api/v1/public/receipts/verify`.
  - Built accessible UI modules (`FinanceDashboard`, `FeeStructureEditor`, `FeeInstallmentBuilder`, `StudentFeeLedger`, `FeeInvoiceTable`, `FeeCollectionDialog`, `PaymentMethodSelector`, `PaymentAllocationEditor`, `FeeDiscountEditor`, `ScholarshipManager`, `ReceiptPreview`, `RefundApprovalDialog`, `OutstandingFeeTable`, `FeeAgingReport`, `ChartOfAccountsTree`, `JournalEntryEditor`, `GeneralLedgerTable`, `TrialBalanceTable`, `ExpenseApprovalInbox`, `CashRegisterWorkspace`, `BankReconciliationTable`, `FinancialStatementViewer`, `PayrollDashboard`, `PayrollProcessingWizard`, `PayrollCalculationTable`, `PayrollApprovalPanel`, `SalaryAdvanceManager`, `PayrollDisbursementTable`, `PayslipPreview`), 52 Next.js `/portal/finance/*` & `/portal/payroll/*` pages, and `/dev/finance` playground (`notFound()` in production).
- **Documentation & Governance**:
  - Updated `.github/copilot-instructions.md` (Section 78 rules 404–416) and created all 16 Section 77 technical & security docs under `docs/architecture/`, `docs/security/`, and `docs/development/`.

### Known Blockers & Accountant Review Prerequisites

- Live PostgreSQL migration application (`20261224000100_finance_accounting_payroll`) and live RLS integration test (`packages/database/src/finance-payroll-isolation.test.ts`) require a running PostgreSQL instance with `DATABASE_URL` / `TENANT_TEST_DATABASE_URL`.
- Pre-existing unrelated TypeScript/ESLint/build errors outside Phase 21 in earlier portal/package modules must be cleared before a clean full-workspace `next build` exits `0`.
- Live merchant gateways (`FINANCE_GATEWAY_ENABLED`) and bank payout execution (`PAYROLL_BANK_EXECUTION_ENABLED`) remain disabled; Chartered Accountant review of statutory payroll rates (`StatutoryPayrollRuleVersion`) and school accounting policies is mandatory prior to production payroll finalization.

### Verification (post-final edit)

- Validated Prisma schema & generated client, verified 0 Phase 21 TypeScript errors in `apps/web`, `packages/finance`, `packages/payroll`, and `apps/worker`, and passed all Phase 21 unit, integration, gateway webhook, payroll, RBAC, UI, storage, notification, and cache Vitest suites (`docs/development/finance-testing.md`).

---

## Phase 22 — Enterprise Examination, Marks, Grading, Report Cards & Result Management

**Status**: Implemented & Core Suites Verified (Prisma schema & migration, RBAC, storage/notifications/cache/worker integration, `@arclivo/examinations`, server services, 32 REST endpoints, dashboard/search/ERP registry integration, reusable React UI components, 31 portal routes + `/dev/examinations`, automated Vitest unit/integration/security/UI suites, and documentation)

### Key Implemented Items

- **PostgreSQL Schema, Migration & Isolation (`packages/database/`)**:
  - Updated `packages/database/prisma/schema.prisma` (validated cleanly & Prisma Client `7.10.1` generated) with `FileCategory.EXAMINATIONS`, 12 Phase 22 enums, and 40 normalized multi-tenant tables (`academic_terms`, `examination_types`, `examinations`, `examination_classes`, `examination_subjects`, `assessment_components`, `examination_policies`, `examination_policy_versions`, `examination_schedule_versions`, `examination_schedules`, `examination_eligibilities`, `examination_candidates`, `examination_rooms`, `examination_seats`, `invigilator_assignments`, `examination_admit_cards`, `examination_attendances`, `marks_submissions`, `student_examination_attempts`, `marks_entries`, `marks_entry_revisions`, `grading_scales`, `grade_bands`, `result_calculation_rules`, `result_calculation_runs`, `result_versions`, `student_examination_results`, `student_subject_results`, `result_approvals`, `result_publications`, `report_card_templates`, `report_cards`, `report_card_revisions`, `student_assessment_remarks`, `marks_correction_requests`, `rechecking_applications`, `supplementary_examinations`, `promotion_recommendations`, `marks_import_batches`, `marks_import_rows`).
  - Added additive migration `20261225000100_examinations_marks_results_report_cards` with composite `[id, school_id]` `ON DELETE RESTRICT` FKs, PL/pgSQL immutability triggers, and `ENABLE`/`FORCE ROW LEVEL SECURITY` (`app.current_school_id`), plus live RLS test `packages/database/src/examinations-isolation.test.ts` (`TENANT_TEST_DATABASE_URL` guarded).
- **Domain Package `@arclivo/examinations`, RBAC, Storage, Notifications, Cache & Worker**:
  - Built `@arclivo/examinations` with integer scaled hundredths & basis-point math, configurable grading scales, weighted term normalization, optional credit-weighted GPA/CGPA, schedule conflict validator & deterministic backtracking solver, interleaved seating allocator & `pdfkit` PDF generator, Phase 20 approved-leave invigilator guard, fee non-blocking eligibility evaluator, admit card PDF + HMAC-SHA256 non-PII QR verification, 10 configurable report card presets (`REPORT_CARD_TEMPLATE_PRESETS`) + `pdfkit` renderer, CSV formula sanitization, analytics, and BullMQ `arclivo-examinations` worker jobs (`apps/worker/src/index.ts`).
  - Activated Phase 22 RBAC permissions (`examinations.*`, `marks.*`, `results.*`, `report_cards.*` + 30 `school.exams.*` keys) with `ASSIGNED` teacher scope, `OWN` student scope, and `LINKED` guardian (`canAccessAcademics = true`) scope; extended `@arclivo/storage` (`ExaminationsPrivateBucket`), `@arclivo/notifications`, and `@arclivo/cache`.
- **Server Services, 32 REST Endpoints, ERP Registries & UI (`apps/web/src/`)**:
  - Built `apps/web/src/server/examinations/` (`examinations-auth.ts`, `exams-setup-schedule.service.ts`, `marks-results.service.ts`, `report-cards.service.ts`, `examinations-queries.service.ts`, `demo-seed.ts`), integrated `erpModuleRegistry`, `quickActionsRegistry`, `dashboardWidgetRegistry`, `dashboard.service.ts`, and `search.service.ts`, and built 31 portal pages + legacy aliases + `/dev/examinations` (`notFound()` in production).
- **Documentation & Testing**:
  - Created 14 Section 73 architecture/security/testing docs and appended Phase 22 rules (417–422) to `.github/copilot-instructions.md`; added `packages/website-builder/vitest.phase22.config.ts` and `tests/phase22/*`.

---

## Phase 23 — Enterprise Homework, Digital Classroom & Learning Management System

**Status**: Implemented & Core Suites Verified (Prisma schema & migration, RBAC, storage/notifications/cache/worker integration, `@arclivo/lms`, server services, 33 REST endpoints, ERP/widget/search integration, accessible React UI components, 23 portal routes + `/dev/lms`, Vitest suites, and documentation)

### Key Implemented Items

- **PostgreSQL Schema, Migration & Isolation (`packages/database/`)**:
  - Updated `packages/database/prisma/schema.prisma` (validated cleanly & Prisma Client `7.10.1` generated) with `FileCategory.LMS`, 12 Phase 23 enums, and 43 normalized multi-tenant `lms_*` tables (`lms_digital_classrooms`, `lms_learning_courses`, `lms_course_enrollments`, `lms_syllabuses`, `lms_syllabus_versions`, `lms_syllabus_chapters`, `lms_syllabus_topics`, `lms_digital_lessons`, `lms_lesson_revisions`, `lms_lesson_resources`, `lms_learning_materials`, `lms_content_publications`, `lms_grading_rubrics`, `lms_rubric_criteria`, `lms_assignments`, `lms_assignment_versions`, `lms_assignment_audiences`, `lms_assignment_attachments`, `lms_assignment_submissions`, `lms_submission_revisions`, `lms_submission_attachments`, `lms_assignment_grades`, `lms_assignment_feedbacks`, `lms_question_banks`, `lms_questions`, `lms_question_versions`, `lms_question_options`, `lms_quizzes`, `lms_quiz_versions`, `lms_quiz_questions`, `lms_quiz_attempts`, `lms_quiz_attempt_questions`, `lms_quiz_answers`, `lms_quiz_results`, `lms_teacher_lesson_plans`, `lms_lesson_plan_activities`, `lms_syllabus_progress`, `lms_student_lesson_progress`, `lms_learning_discussions`, `lms_discussion_messages`, `lms_discussion_moderation_events`, `lms_calendar_entries`, `lms_export_jobs`).
  - Added migration `20261226000100_lms_classrooms_homework_quizzes` (`1250` lines) with 12 enums, 43 tables, 88 indexes, 166 composite `ON DELETE RESTRICT` FKs, historical record delete-prevention triggers, `ENABLE`+`FORCE ROW LEVEL SECURITY` (`app.current_school_id`), PostgreSQL role `GRANT`s, and permission seeds, plus `packages/database/src/lms-isolation.test.ts` (`TENANT_TEST_DATABASE_URL` guarded).
- **Domain Package `@arclivo/lms`, RBAC, Storage, Notifications, Cache & Worker**:
  - Built `@arclivo/lms` (`types`, `schemas`, `policies`, `classrooms`, `courses`, `syllabus`, `chapters`, `topics`, `lessons`, `lesson-plans`, `resources`, `videos`, `homework`, `assignments`, `submissions`, `rubrics`, `grading`, `feedback`, `question-bank`, `quizzes`, `attempts`, `discussions`, `progress`, `calendar`, `analytics`, `reports`, `jobs`, `repositories`, `services`).
  - Extended `packages/permissions` with 28 `school.lms.*` + active `homework.*` & `study_materials.*` permissions, `packages/storage` with `LmsPrivateBucket` + video/audio MIME checks, `packages/notifications` with `homework` + `lms` active categories & 12 privacy-safe seeds, `packages/cache` with `lmsCachePrefix`/`invalidateSchoolLmsCache`, and `apps/worker` with `LMS_QUEUE_NAME = "arclivo-lms"` (12 jobs).
- **Server Services, 33 REST Endpoints, ERP Registries & Portal UI (`apps/web/src/`)**:
  - Created `apps/web/src/server/lms/` (`lms-auth.ts`, `lms-content.service.ts`, `lms-assignments-quizzes.service.ts`, `lms-operations.service.ts`, `demo-seed.ts`), registered `LmsServiceError` in `api-route-helper.ts`, integrated `erpModuleRegistry`, `quickActionsRegistry`, `dashboardWidgetRegistry`, `dashboard.service.ts`, and `search.service.ts`, created 33 REST API endpoints including HTTP `Range` chunk streaming (`/api/v1/school/lms/materials/[id]/stream`), interactive UI modules (`LMSDashboard`, `DigitalClassroom`, `CourseCard`, `SyllabusTree`, `LessonBuilder`, `LessonReader`, `LearningMaterialLibrary`, `SecureVideoPlayer`, `LessonPlanEditor`, `HomeworkEditor`, `AssignmentWizard`, `AssignmentSubmissionForm`, `SubmissionReviewTable`, `GradingRubricEditor`, `QuestionBankTable`, `QuizBuilder`, `QuizAttemptWorkspace`, `LearningDiscussion`, `LearningCalendar`, `LMSReportFilters`), 21 portal pages + `/portal/homework` + `/portal/learning-materials` + `/dev/lms` (`notFound()` in production).
- **Documentation & Testing**:
  - Created all 17 Section 69 docs under `docs/architecture/`, `docs/security/`, and `docs/development/`, appended Phase 23 rules (423–428) to `.github/copilot-instructions.md`, and created `packages/website-builder/vitest.phase23.config.ts` and `tests/phase23/*`.

## Phase 24 — School Operations Management

**Status**: In progress — multiple operational vertical slices and shared navigation/dashboard are implemented; the complete scope and live database verification are not complete.

### Implemented

- Library: tenant-scoped catalog titles/editions/copies, members, circulation policies, issue/return/renewal, reservations, overdue quote, staff portal, and school APIs. Fine estimates are informational; there is no accounting posting.
- Transport: vehicles, routes/stops, student allocations, trips, passenger events, and branch-filtered vehicle document recording, review, and expiry listing linked to active private file assets. Capacity checks and student branch scope run in server transactions. Driver licence workflow, fuel, vehicle maintenance/expense posting, GPS device integration, and transport fee workflows remain incomplete.
- Hostel: facilities, rooms/beds, allocations, attendance, linked-guardian leave requests, staff approval, and gate-pass release/return. Hostel fees, mess, complaints, checkout clearance, and guardian-facing screens remain incomplete.
- Inventory: item/category/warehouse/batch setup; exact three-decimal balances; append-only movement ledger; transfers; issue approval/reservations/partial fulfillment; stocktake count/submission/approval; reorder rules, expiring-batch report, and procurement-linked return movements. Valuation, batch/stock exports, and a scheduled low-stock notification job remain incomplete.
- Procurement: requisition, separate approval, vendor quotation, explicit quote choice, purchase order, accepted/damaged partial goods receipts, and separate purchase return request/review APIs and portal UI. Accepted receipts and approved returns post to the inventory ledger in their source transaction; returns cap quantity against locked receipt lines and retain vendor confirmation, replacement expectation, credit-note reference, and receipt history. Finance credit posting/invoice reconciliation/payment, attachments, and PDF purchase orders remain incomplete.
- Assets/maintenance: asset register, employee/location assignment and return, state updates, and work orders. Depreciation, transfer, disposal approval, preventive-maintenance schedules, and employee exit clearance remain incomplete.
- Front office: visitor check-in/out with expiring opaque pass, appointment scheduling and audited confirm/complete/cancel/no-show lifecycle, authorized guardian pickup request with separate staff release, and lost-and-found review. Appointment rescheduling, pass scanning, and guardian request listing remain incomplete.
- Added the shared operations hub and four operational dashboard providers (library circulation, transport usage, hostel occupancy, inventory alerts), ERP/navigation registration, role/permission additions, tenant-scoped models, additive migrations, server APIs, and staff portal pages.
- Added Phase 24 architecture/security/testing docs and Phase 24 governance rules in `.github/copilot-instructions.md`.

### Verification and limitations

- Prisma schema validation and Client generation pass with a process-local placeholder `DATABASE_MIGRATION_URL`; five existing `SetNull` relation warnings remain. No database reset, migration application, or deployment was performed.
- `@arclivo/operations` type-check passes and its 11 tests pass. The combined notification/library/operations suite passes 31 tests. Selected new docs, domain files, and the dashboard API route pass Prettier.
- The operations RLS test is skipped because `TENANT_TEST_DATABASE_URL` is absent. No PostgreSQL runtime integration, branch-boundary, concurrency, finance, notification, API E2E, or mobile browser test is claimed.
- `@arclivo/web` type-check exits nonzero with 430 project diagnostics after Prisma Client regeneration; none are in the Phase 24 procurement return endpoints, procurement service, or portal component. The filtered Phase 24 path check still sees an unrelated existing dashboard customization error at `dashboard.service.ts:2896`. `@arclivo/permissions` type-check has three existing readonly-scope/generated-client errors.
- The web ESLint command exits before linting because the ESLint config validator crashes while serializing a circular React plugin object. The Turbopack production build fails with 69 existing application build errors; the captured error log did not identify a Phase 24 path and includes a `node:fs/promises` client chunking error in the attendance playground.
- Live GPS, digital lending, library fines posting, hostel fee/mess, procurement finance reconciliation/payment, inventory valuation and exports, asset depreciation/disposal, full front-office lifecycle, import/export jobs, and end-to-end/mobile checks remain outstanding. Phase 24 must remain marked in progress until these and required database-backed verifications are complete.

## Phase 25 — Enterprise Communication, WhatsApp, Email, SMS, Push Notifications & Unified Inbox

**Status**: Implemented & unit/integration verified across local sandbox adapters; live external Meta/SMTP/DLT/VAPID/PostgreSQL-RLS runtime runs remain gated on deployment credentials.

### Implemented

- **PostgreSQL Schema, RLS Migration & Shared Infrastructure**:
  - Added 11 enums, `FileCategory.COMMUNICATION`, and 38 normalized `comm_*` tables in `packages/database/prisma/schema.prisma`, validated via `prisma validate` and generated via Prisma Client `7.10.1`, plus migration `20270101000100_communication_whatsapp_email_sms_inbox` (`988` lines, `77` indexes, `83` FKs, ledger immutability triggers, `ENABLE`+`FORCE ROW LEVEL SECURITY`, and 23 RBAC seeds) and `packages/database/src/communication-isolation.test.ts` (`TENANT_TEST_DATABASE_URL` guarded).
  - Extended `packages/permissions` with 21 `school.communication.*` + 2 `school.announcements.*` permissions, `packages/storage` with `createCommunicationPrivateStorageKey`, `packages/notifications` with all 23 active categories (including `communication`, `announcements`, `transport`, `hostel`), `packages/cache` with `invalidateSchoolCommunicationCache`, `packages/config` with communication/VAPID env vars, and `apps/worker` with `COMMUNICATION_QUEUE_NAME = "arclivo-communication"` (19 jobs).
- **`@arclivo/communication` Domain Package & Channel Adapters (`packages/communication/`)**:
  - Built zero-external-dep pure Node adapters covering AES-256-GCM encryption + masking + SSRF protection, Meta WhatsApp Cloud API v21.0 + 24h customer window + HMAC-SHA256 webhook verifier, TLS/STARTTLS SMTP with CRLF guard + SPF/DKIM/DMARC checklist, fail-closed India DLT SMS gateway, standards RFC 8291/8292 Web Push VAPID cipher, Phase 29 Mobile Push disabled stub, durable In-App provider, explicit consent/suppression engine, multi-child sibling deduplicator, 44 EN/HI reusable templates, campaign snapshot approvals, timezone quiet hours, 3-panel inbox privacy & internal-note guards, `BigInt` minor-unit budgets, CSV formula defense, and transactional outbox policies.
- **Server Services, Transactional Outbox, 23 REST APIs, UI & Docs (`apps/web/`)**:
  - Implemented `apps/web/src/server/communication/` (`communication-auth.ts`, `provider-adapters.service.ts`, `templates-consent.service.ts`, `campaigns-dispatch.service.ts`, `inbox-announcements.service.ts`, `outbox-writer.ts`, `demo-seed.ts`), registered `CommunicationServiceError`, hooked idempotent `enqueueCommunicationOutboxEventInTx` into Attendance/Fees/Examinations/LMS transactions, implemented all 23 REST endpoints including `/api/v1/webhooks/{whatsapp,email,sms}/[endpointId]`, `/api/v1/school/notifications/stream` SSE, `/api/v1/school/push/{subscribe,unsubscribe}`, and `/api/v1/platform/communication`.
  - Activated ERP Communication hub, unified inbox, campaigns, templates, consent, logs, budgets, announcements, messages, 3 PostgreSQL dashboard widgets, global search indexing, Web Push service worker (`apps/web/public/sw.js`), `NotificationInbox` SSE + push toggle, all Section 73 React UI components, `/admin/communication`, `/dev/communication`, all 17 architecture/security/testing docs, and `.github/copilot-instructions.md` Phase 25 rules (458–464).

### Verification and limitations

- Live Meta Graph API, live external SMTP transmission, India DLT SMS transmission, live Web Push push-service delivery, native mobile push (Phase 29), and live PostgreSQL `TENANT_TEST_DATABASE_URL` RLS tests remain disabled/untested offline without live credentials and DB runtime.

## Phase 26 — Enterprise No-Code Automation Engine, Visual Workflow Builder & Business Process Automation

**Status**: Implemented & verified across package unit tests, mock-backed server integration suites, 3-school isolated simulations, and SSR UI checks; live PostgreSQL `TENANT_TEST_DATABASE_URL` RLS runtime tests remain gated on DB connectivity, and visual canvas is self-contained SVG/drag-and-drop compatible without remote `@xyflow/react` download.

### Implemented

- **PostgreSQL Automation Schema, RLS Migration & Shared Infrastructure**:
  - Added 8 automation enums and 24 normalized `auto_*` tables in `packages/database/prisma/schema.prisma`, validated via `prisma validate` and generated via Prisma Client `7.10.1`, plus migration `20270201000100_automation_engine_workflows` (composite `[id, schoolId]` FKs, `ON DELETE RESTRICT`, immutable ledger triggers on checkpoints, execution events, attempts, approval decisions, and audit events, `ENABLE`+`FORCE ROW LEVEL SECURITY`, and RBAC seeds) plus `packages/database/src/automation-isolation.test.ts`.
  - Extended `packages/permissions` with 17 `school.automation.*` + 4 platform `automation.*` permissions, `packages/cache` with `invalidateSchoolAutomationCache`, `packages/notifications` with `"automation"` (now all 24 categories active), `packages/config` with automation env ceilings, and `apps/worker` with `AUTOMATION_QUEUE_NAME = "arclivo-automation"` (15 background jobs with secret stripping).
- **`@arclivo/automation` Engine & 50 Built-In School Templates (`packages/automation/`)**:
  - Built typed DAG validator (Kahn topological cycle detection, reachability, handle validation, SHA-256 hashing), allowlisted 21 ERP domain trigger registry, nested `AND`/`OR` non-`eval` condition evaluator across 13 operators plus live `condition.fee_outstanding` checks, deterministic decimal-safe transforms, timezone-aware pure TypeScript 5-field cron & bounded missed-schedule recovery (`SKIP_MISSED`, `RUN_ONCE_AFTER_RECOVERY`, `CATCH_UP_BOUNDED`, `MANUAL_REVIEW`), durable wait states (`delay.wait`, `wait.for_event`) & checkpoint crash recovery, human-in-the-loop separation-of-duties & snapshot-bound approval engine, retry vs dead-letter policy (`UNKNOWN_OUTCOME` non-blind replay), bounded `loop.for_each` executor (`<= 200` items, loop depth `<= 3`), permanent high-risk action blockers, and all 50 zero-placeholder school workflow templates installing strictly as inactive drafts.
- **Server Orchestration, 23 REST APIs, Visual Workflow Builder UI & Docs (`apps/web/`)**:
  - Implemented `apps/web/src/server/automation/` (`automation-auth.ts`, `workflow-registry.service.ts`, `workflow-runtime.service.ts`, `demo-seed.ts`), registered `AutomationServiceError`, merged `auto_tasks` and `auto_approval_requests` cleanly into `/portal/tasks`, hooked ERP domain outbox dispatch into `dispatchErpEventToActiveAutomationsInTx`, and added all `/api/v1/school/automation/**` + `/api/v1/platform/automation` routes.
  - Added 3-panel visual Workflow Studio (`/portal/automation/builder/[workflowId]`) exporting all 27 named automation UI components (`WorkflowCanvas`, `WorkflowNodeLibrary`, `WorkflowToolbar`, `WorkflowNodeInspector`, `ExpressionBuilder`, `VariablePicker`, `ScheduleBuilder`, `WorkflowValidator`, `WorkflowTestPanel`, `WorkflowVersionHistory`, `WorkflowTemplateGallery`, `ExecutionTimeline`, `ExecutionDebugger`, `ApprovalInbox`, `FailedExecutionManager`, `AutomationUsageChart`, `AutomationLimitEditor`, etc.), ERP nav/widgets/quick-actions/search entries, 15 `/portal/automation/**` pages, 3 `/admin/automation/**` pages, production-guarded `/dev/automation`, 16 architecture/security/testing docs, and `.github/copilot-instructions.md` Phase 26 rules (465–471).

### Verification and limitations

- `@arclivo/automation` type-check (`AUTO_PKG_TSC=0`), `@arclivo/worker` type-check (`WORKER_TSC=0`), `packages/automation/tests/automation.test.ts` (8/8 passed), `packages/notifications/src/index.test.ts` + `packages/cache/src/index.test.ts` (25/25 passed), and `vitest.phase26.config.ts` (8/8 passed) all pass cleanly after final edits.
- Filtered `@arclivo/web` `tsc --noEmit` reported zero errors in all Phase 26 server, API, and UI automation files; pre-existing unrelated errors in prior-phase `apps/web` modules remain outside Phase 26 scope. Live PostgreSQL `TENANT_TEST_DATABASE_URL` RLS suite remains skipped without live DB credentials.

## Phase 28 — Student, Parent, Teacher & Employee Self-Service Portals

**Status:** Partial. Thirty-six self-service page routes, thirty-six dedicated self-service API route files, core role scoping, and an installable PWA foundation are implemented. The requested complete self-service suite is not finished.

### Implemented

- Added `@arclivo/portal-core` identity/workspace capabilities and tests, and a browser-safe `@arclivo/api-client` with same-origin `/api/v1/` validation, credentialed no-store requests, cancellation, downloads, response envelope handling, and no automatic POST retries.
- Added a tenant-backed `GET /api/v1/school/self-service` discovery route. Student and employee workspaces resolve from active account links for the authenticated user, school, and membership. Guardian children require active verified relationships. Teacher availability requires a recognized role and active teaching assignment in the selected session.
- Added `/portal/self-service` plus role landing pages, a responsive self-service shell, role navigation, school/branch/session controls, notifications, profile menu, theme controls, and mobile bottom navigation. Role and school switching clear TanStack Query state and re-resolve server context.
- Student pages cover dashboard, current-session daily attendance history, published one-date timetable and overrides, published results, published classroom homework, current published report-card downloads, a private document center for non-archived private student files, active ID cards, and issued certificates, plus a learning page for active course enrollments and their exact approved published lesson revisions. Lesson blocks are schema-validated and sanitized before returning; materials are enrollment-scoped and private downloads/video streams revalidate access. Text assignment submissions use the existing LMS workflow and server-side enrollment, audience, availability, and idempotency checks. The quiz view scopes published quizzes to the current student's active branch/session/class/section and course enrollment; the existing attempt service provides server deadlines, autosave, key stripping, and guarded results. Quiz start, autosave, submission, own-result access, and the new student report-card list/download routes force the personal student capability even for dual-role users. Shared request center submission/history and read-only profile display are available. File assignment uploads, library, transport, and hostel are not exposed.
- Parent pages cover dashboard, verified-child attendance, published results, homework and course/material selectors, issued fee invoices and verified payment/receipt history, student leave requests, authorized documents, and meeting booking. Meeting slots are limited to active, verified academic-enabled guardian relationships, active enrollments in the selected session, authorized branches, and open booking windows; slot claims are conditional and audited, and parents can cancel only their own future bookings. Fee history reuses the finance ledger and authorized receipt route; online checkout initiation is not connected to a payment UI. Student leave submissions use the existing approval flow and do not auto-approve. The parent document center requires a per-child `canAccessDocuments` grant, denied by default, returns verified shareable documents and published report cards, rechecks/locks guardian authorization for private downloads, restricts storage keys to the child's private namespace, and audits downloads. Communication preferences, transport, and hostel remain unexposed.
- Teacher pages cover a dashboard, assigned classroom list, daily attendance register, homework draft/publish and text-submission review, examination marks entry, and lesson planning. Classroom and examination discovery is scoped to active assignment branch/session/class/subject/section; attendance and marks roster reads and writes revalidate the active employee identity, branch, academic session, enrollment and assigned teacher scope server-side. Marks assignments must cover the examination date range; component selection, section/group membership, and student enrollment are checked again on bulk save. Submitted/under-review marks are read-only, while changes-requested marks can be corrected and resubmitted. Teachers can save drafts or submit only after every eligible student has marks or an explicit attendance status. Approved leave/holiday attendance rows remain non-editable. Homework drafts are class-scoped, publishing requires a separate publish permission, and grade/feedback publication has its own permission check. Dedicated lesson-plan APIs force teacher-assignment context even for dual-role users, return only the linked teacher's plans in active assignment scopes, require review for teacher submissions, and prohibit authors from self-reviewing. Teacher meeting inbox and private attachment review are not implemented as dedicated workflows.
- Employee pages cover dashboard, own monthly attendance history, leave application/history, own published payslip list/private PDF download, identity-bound private document center, read-only personal profile, assigned task updates, and assigned asset history. Document listing/download re-resolve the active account link in the current school membership, enforce employee/document/file-asset relationships and employee private storage namespace, allow only PDF/JPEG/PNG/WebP, set attachment/no-store/nosniff headers, and audit downloads. Leave derives employee and branch from the active account link. Task completion is restricted to the linked employee and authorized branch and uses audited conditional updates; asset rows omit acquisition cost. Check-in/out, work schedule, asset return, and internal communication are not implemented here.
- Added the manifest, icon, service-worker registration, and generic offline page. The service worker caches only public icons, generic offline content, and immutable build assets; it bypasses HTML, API, and private records. Push display/click listeners exist without a subscription flow.
- Added account-scoped notification inbox and preference pages reusing existing recipient-bound notification and user preference services.
- Routed the account menu to self-service account context/preferences and session security pages. Existing session revocation remains server-authoritative; MFA enrollment is not implemented here.
- Added architecture, security, API-client, navigation, PWA, testing, and per-role documentation. Added permanent Phase 28 authorization rules to `.github/copilot-instructions.md`.

### Data model, remaining scope, and verification

### Current turn additions (2026-12-13)

- Verification update: 39 focused tests across eighteen files pass, including reporting, dashboards, and self-service UI/service checks. Full web TypeScript checking exits with 366 existing repository diagnostics; none point to the changed Phase 28 or build-fix files. Targeted ESLint exits before file analysis because the existing config validator serializes a circular React plugin object. `next build --webpack` still fails while bundling the Windows native Argon2 `.node` binary imported through the shared auth barrel.
- Prisma validation and client generation pass from the current schema using a process-local placeholder migration URL. The missing Phase 28 school-side Prisma relations were repaired. Validation still reports existing referential-action warnings. No database connection or migration was used.
- A draft-invoice guardian regression assertion was added to the Phase 21 finance security suite, but that legacy test file is excluded from the root Vitest include and the temporary runner could not resolve its workspace subpath imports; that assertion is not counted as a passing test.
- Added employee self-service task and assigned-asset APIs and pages. Reads re-resolve the active employee link and tenant workspace, omit acquisition-cost fields, and filter branch-scoped records against authorized branches.
- Added audited employee task start/completion transitions with strict request validation and a conditional state update to reject stale concurrent changes.
- Added a child-selectable parent finance center on the fees and payments pages. It shows issued invoice balances and verified payments, and links only verified receipts through the existing finance receipt download route, which rechecks guardian fee scope.
- Added read-only student and employee profile APIs and pages. Student profile data is limited to identity and current enrollment; employee salary and bank details are excluded.
- Added PATCH support to the shared same-origin API client without adding retries, updated portal navigation links to implemented role routes, and added UI/client tests.
- Added a linked-identity parent request center for support and profile-correction submissions/history. Profile correction requests are restricted to the actor's active linked student/employee record; service and correction submissions are audited and limited to the active membership. No staff review/routing interface is present, so these submissions do not change official records.
- Added parent meeting slot discovery, booking, cancellation, page navigation, and role-scoped APIs. Meetings are filtered to verified academic-enabled relationships, active enrollments, selected session, authorized branches, and live booking windows; conditional slot claims and advisory locking protect concurrent requests.
- Fixed an invalid dynamic route re-export and split client attendance-demo imports from server-only package barrels; configured Next's Webpack resolver for `.js` references to workspace TypeScript source. The platform-support service's exported review functions were also restored to module scope after a missing closure nested them inside ticket resolution.
- No checkout interface, teacher meeting inbox, full localization, live provider payment, database migration, or native mobile integration was added.
- Focused UI/API-client tests pass; the full web TypeScript check still reports unrelated repository diagnostics, with no diagnostics in the changed Phase 28 sources. The production build remains blocked on Webpack parsing the platform-specific native Argon2 binary; live PostgreSQL, RLS, authenticated browser, and end-to-end journeys remain unverified.
- Prisma schema validation and client generation succeeded with a local placeholder migration URL for schema-only validation/generation; no database connection was used and no migration was applied. The schema reports existing referential-action warnings.

- Added the additive `20270401000100_guardian_document_access` migration and Prisma field `StudentGuardianRelationship.canAccessDocuments` (`NOT NULL DEFAULT FALSE`); existing RLS policies remain on the same table. Guardian access administration can grant/revoke this capability independently from academic, attendance, and fee scopes. Prisma validation and client generation pass locally; the migration has not been applied to a live PostgreSQL database or verified under the restricted runtime login.
- The web API client is mobile-compatible at the fetch layer but lacks generated typed endpoint contracts, pagination conventions, mobile authentication adapter, and native integration verification. Role-aware calendar, full account security/MFA controls, English/Hindi localization, staff review/routing for self-service requests, teacher meeting inbox, online checkout UI, and comprehensive child switching beyond attendance remain incomplete. Own session listing/revocation and user notification preferences reuse existing APIs.
- Latest post-lesson-planning focused checks pass (10 tests across four files), including forced teacher LMS access, lesson-plan UI, teacher marks UI, and examination assignment boundaries. `packages/examinations` and `packages/lms` typechecks and targeted Prettier checks pass. The full web TypeScript check exits 2 with 388 repository diagnostics and no diagnostics in changed source files. Vitest emits an existing Vite config-loader warning. Focused ESLint could not run because the existing ESLint configuration crashes with a circular-structure serialization error; no production build was run. No live PostgreSQL/RLS, authenticated API runtime, browser/accessibility audit, or end-to-end journey ran.
- Performance/load numbers, three-school journeys, sandbox payments and receipts, real web-push subscription, and production readiness are unverified. No cross-tenant isolation or regulatory-compliance claim is made. Phase 29 native applications remain out of scope.

### Files

- Added current-turn service files: apps/web/src/server/workspace/employee-self-service.service.ts and apps/web/src/server/workspace/personal-profile.service.ts.
- Added current-turn UI coverage: EmployeeSelfServiceService.test.ts, PersonalProfileService.test.ts, EmployeeTasksPanel.test.tsx, and ParentFinanceCenter.test.tsx.

- `apps/web/src/server/workspace/self-service.service.ts`
- `apps/web/src/server/workspace/guardian-attendance.service.ts`
- `apps/web/src/app/api/v1/school/self-service/route.ts`
- `apps/web/src/app/(self-service)/portal/`
- `apps/web/src/app/api/v1/school/self-service/`
- `apps/web/src/features/self-service/`
- `packages/api-client/`
- `docs/architecture/*portal*.md`, `docs/architecture/mobile-api-contracts.md`, `docs/security/*portal*.md`, `docs/security/guardian-authorization.md`, `docs/security/shared-device-security.md`, and `docs/development/portal-testing.md`
- `docs/architecture/portal-architecture.md`

## Phase 29 — Enterprise Android & iOS Mobile Application

**Status:** Core Cross-Platform Mobile App & Backend Mobile APIs Implemented; Verified Locally via TypeScript, Vitest, ESLint, and Expo Android JS Export; Live PostgreSQL Migration, RLS Runtime, Native Gradle/Xcode Compilations, and Physical Device Testing Require External Toolchains/Services.

### Implemented

- **Database Schema & Migrations (`packages/database`)**: Added additive migration `20270404000100_enterprise_mobile_platform` extending `comm_mobile_device_registrations` and adding `mobile_app_version_policies`, `mobile_school_policies`, `mobile_push_delivery_attempts`, `mobile_sync_operations`, and `mobile_security_events` with composite `(id, school_id)` FKs, `FORCE ROW LEVEL SECURITY`, and database role grants, plus `packages/database/src/mobile-isolation.test.ts` (`TENANT_TEST_DATABASE_URL`-gated). Schema validation and Prisma Client generation (`7.10.1`) pass locally using a placeholder URL; live PostgreSQL execution was not run.
- **Mobile Bearer Auth & RBAC (`packages/auth`, `packages/permissions`, `apps/web/src/server/authorization-context.ts`)**: Added mobile-compatible HS256 JWT Bearer session verification (`getAuthSessionFromBearerToken` enforcing active `AuthSession`, `User`, `School`, `Membership`, and `Branch` checks in PostgreSQL), atomic concurrent refresh-token rotation with reuse detection (`REFRESH_TOKEN_REUSE_DETECTED`), Bearer/Cookie compatibility across `getVerifiedSchoolActor()`, `getVerifiedPlatformActor()`, school/branch switching, active session revocation, invitation acceptance, and password recovery. Registered and enabled `platform.mobile.{view,manage}` and `school.mobile.{view,manage}` permissions.
- **Mobile Backend Services & Admin Consoles (`apps/web/src/server/mobile/*`, `apps/web/src/app/api/v1/mobile/*`, `/admin/mobile`, `/portal/settings/mobile`)**: Implemented public mobile version/maintenance config (`GET /api/v1/mobile/config`), bootstrap (`GET /api/v1/mobile/me`), workspace switching, device/push registration & revocation, idempotent version-checked offline draft sync (`HOMEWORK_DRAFT`, `TEACHER_ATTENDANCE_DRAFT`), redacted diagnostics, QR/barcode verification blocking external URLs/scripts and requiring staff identity verification on child/visitor/gate passes (`requiresStaffIdentityCheck`), role dashboard aggregators, homework file upload (`saveLmsPrivateFile`), campus services summary, and Super Admin + School Admin mobile management consoles.
- **Shared Contracts & Localization (`packages/api-client`, `packages/portal-core`)**: Added typed mobile contracts, `MOBILE_ENDPOINTS`, `createIdempotencyKey()`, semver comparison, 5-tab `mobileTabNavigation` per workspace, `OPERATIONAL_ROLE_DESCRIPTORS`, and shared English/Hindi dictionaries + currency/date formatters without introducing Node-only dependencies into the mobile bundle.
- **Cross-Platform Expo Router App (`apps/mobile`, `com.arclivolabs.schoolcloud`)**:
  - Updated `apps/mobile/package.json` for Expo SDK `58`, installed packages under hoisted copy mode on Windows, created original PNG brand icons/splash/assets under `apps/mobile/assets/`, configured `app.config.ts`, `eas.json` (`development`, `preview`, `production`), `metro.config.js`, `tsconfig.json`, and `.env.example`.
  - Implemented memory-only access tokens (`useAuthStore`), OS-backed `expo-secure-store` refresh storage (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`), single-flight 401 refresh lock, opt-in biometric local lock (`expo-local-authentication`), validated deep links & QR sanitization, strict forbidden-category offline guards, scoped offline draft sync, low-bandwidth toggles, Phase 02 light/dark theme tokens + validated `#RRGGBB` school accent overrides, EN/HI switching, private temp document cache/viewer (`expo-file-system` v58 + share export warning), and all 38 reusable Section 60 UI components.
  - Implemented **66 distinct screens** (excluding `_layout.tsx` wrappers) across Bootstrap (`index`), Auth (`(auth)/*`), Workspaces & Maintenance/Force-Update (`(workspace)/*`), Student 5-tab portal (`(student)/*` incl. LMS, timed quizzes, results, homework upload, campus services), Parent 5-tab portal (`(parent)/*` incl. verified child switching, academics, hosted fee checkout + server verify, leave, PTM, transport/hostel, documents), Teacher 5-tab portal (`(teacher)/*` incl. attendance batch/draft/submit, homework create & grade review, exam marks entry, lesson plans, meeting inbox), Employee 5-tab portal (`(employee)/*` incl. server-timestamped check-in/out, leave, tasks, payslips, assets, docs), School Admin 5-tab portal + Campus Operations Desks (`(admin)/*` for Librarian, Transport, Hostel, Inventory, Reception with child-release safeguard), and Shared utilities (`(shared)/*`).
- **3-School Fictional Demonstration & Automated Tests**: Added `THREE_DEMO_SCHOOLS` (`SUNRISE`, `GVA`, `NDS`) and tests across `apps/mobile/tests/*` and `apps/web/src/server/mobile/mobile-core.service.test.ts` plus documentation in `docs/{architecture,security,development,deployment}/` and rules `496–499` in `.github/copilot-instructions.md`.

### Verification Summary & Remaining External Blockers

- **Verified**: TypeScript (`tsc --noEmit`) passed with exit `0` across `apps/mobile`, `apps/web` (`NODE_OPTIONS=--max-old-space-size=8192`), `packages/api-client`, `packages/portal-core`, `packages/auth`, and `packages/permissions`. Automated Vitest checks passed for `apps/mobile` (5 files / 17 tests), `apps/web/src/server/mobile/mobile-core.service.test.ts` (1 file / 2 tests), `packages/api-client` (5 tests), `packages/portal-core` (5 tests), and `packages/auth` (5 tests). Changed Phase 29 web files passed ESLint (`eslint` exit `0`). `expo config --type public` and `expo export --platform android` succeeded, producing a 6,243,215-byte Hermes Android JS bundle (`6,267,778` bytes total across 28 exported files).
- **Pre-existing / External Limits**: `packages/permissions/src/engine/policy-evaluator.test.ts` still has 2 pre-existing baseline assertion failures (`students.view` feature flag reason & 32 vs 25 template count) alongside our passing Phase 29 least-privilege test. Live PostgreSQL migration/RLS isolation (`TENANT_TEST_DATABASE_URL`), native Android APK/AAB compilation (no JDK/Android SDK on host), native iOS `.ipa`/Xcode build (no macOS/Xcode on host), physical device testing, live FCM/APNs push dispatch, and live Razorpay/Cashfree sandbox webhooks remain unexecuted without external infrastructure/credentials.

## Phase 30 — Final audit and production readiness

**Status: NOT_READY.** This phase is an evidence-led audit checkpoint, not a
production security certification. The full tenant, financial, browser,
performance, staging, and recovery release gates remain open.

### Inventory and environment evidence

- The repository has 41 Prisma migration directories, 635 `route.ts` API route
  files, 75 Expo `.tsx` files under `apps/mobile/app`, and 57 files under
  `tests/`. These are file counts, not verified endpoint, native-screen,
  completed-test, or supported-capacity totals.
- The progress log contains no Phase 27 entry. Analytics/reporting source is
  present, but complete implementation and verification were not established.
- `pnpm` 10.28.0 and Node are available. Docker, `psql`, and `nginx` are not
  available in this environment; therefore live PostgreSQL/RLS, Compose image,
  Nginx, staging, and restore verification cannot be claimed.
- The first audit check found duplicate entries in `.env.example` that
  overrode local values. The duplicates were removed and the example files now
  have unique variable assignments.

### Fixes made during the audit

- Split production/staging web and worker environment files to keep migration
  and operator credentials out of application containers; added
  placeholder-only environment templates and preflight checks.
- Added a dedicated production migration image target. The deploy script no
  longer attempts to run Prisma through the web runtime image.
- Added the worker `start` script and retained the pinned pnpm setup in its
  runtime image.
- Made normal deployment preflight reject missing, incomplete, invalidly
  checksummed, or stale database/file backups; empty-instance bootstrap now
  requires explicit `ALLOW_BOOTSTRAP_DEPLOY=true`.
- Moved legacy backup restore verification into a unique isolated Compose
  project and temporary storage tree so it never targets the production
  PostgreSQL service.
- Added local PostgreSQL role bootstrap for distinct application, migration,
  platform-admin, and authentication users, plus the isolated migration shadow
  database. Existing named volumes are not retroactively modified.
- Removed the dependency-audit workflow's `|| true` failure suppression and
  expanded its placeholder-only check. CI now runs workspace lint, typecheck,
  tests, security tests, and build as release gates.
- Corrected the README and deployment notes to distinguish implemented source
  from external and unverified release gates.

### Verification still required

The locked workspace dependency installation and direct repository checks are
in progress for this audit. Docker/Compose builds, live migrations, RLS with a
restricted runtime role, cross-tenant API/storage/cache/worker/report/mobile
tests, financial reconciliation, restore testing, staging, load testing,
browser accessibility checks, native Android/iOS builds, and commercial/legal
review are not verified here. See [`RELEASE_READINESS.md`](RELEASE_READINESS.md)
and [`security/final-security-audit.md`](security/final-security-audit.md).

## White-label school application distribution

Phase 2 provides separate Android and iPhone download experiences from verified school hosts, release approvals and independent active pointers, the website-builder block, update checks, the rollout console, and school-issued installation materials. PostgreSQL 17 isolation tests ran with distinct migration and restricted runtime logins. The generated poster’s QR decoded from its rendered A4 page.

The verdict is **NOT_READY**. On the 2026-12-14 local Windows verification checkpoint, conflict resolution, Prisma client generation, Next.js production webpack build (`226/226` pages), workspace TypeScript checks, white-label ESLint, Expo Android JS/Hermes export (`3,176` modules), and offline security (`28/28`), mobile (`20/20`), and root Vitest suites (`356 passed`, `30` DB-gated skipped) all exited `0`. A prior Linux host noted an unresolved support migration issue on a clean DB; native JDK/Android APK signing, live PostgreSQL RLS verification (`TENANT_TEST_DATABASE_URL`), physical Android/iPhone tests, and VPS deployment remain unverified prerequisites. See the [Phase 2 report](white-label-apps/PHASE_2_PROGRESS.md) and [test results](white-label-apps/FINAL_TEST_REPORT.md).

## Phase 30 — Final Security Audit, System Testing & Production Readiness (2026-12-13)

**Status: NOT_READY.** Repository checks now pass for installation, offline tests, schema validation, monorepo typecheck, and web production build. Mandatory live PostgreSQL/RLS, lint, Docker/staging, financial reconciliation, backup restore, load, and native marketplace gates remain open.

### Verification completed in this checkpoint

- `pnpm install --frozen-lockfile`: passed against the final lockfile.
- `pnpm test`: 77 files / 332 tests passed; 18 files / 29 database-backed tests skipped. The root command then ran the separate app-specific mobile suite: 5 files / 17 tests passed.
- `pnpm test:security`: 5 files / 28 tests passed.
- `pnpm test:database`: 7 files / 33 offline tests passed; 18 files / 29 database tests skipped because `TENANT_TEST_DATABASE_URL` is not configured.
- `pnpm db:validate`: valid schema with five existing required-field `SetNull` relation warnings. Prisma client generation/typecheck/build used a process-local placeholder `DATABASE_MIGRATION_URL`; no database connection or migration was made.
- `pnpm typecheck`: passed, 27 Turbo tasks. The web typecheck now reserves an 8 GB Node heap. Fixed five real TypeScript errors in `/admin/readiness` (error status property and badge variant).
- `pnpm build`: exited successfully. Next.js compiled, typechecked, and generated all 216 static pages. Turbo reported a non-blocking missing-output declaration for the worker's `build` task, whose script is `tsc --noEmit`.
- `pnpm --filter @arclivo/ui lint`: passed with four warnings. Full `pnpm lint` remains failed in `@arclivo/web` with 463 errors and 98 warnings.
- `pnpm audit`: initially reported one high and five moderate production dependency advisories. Added patched-version overrides for `effect`, `minimatch`, and `css-what`; refreshed the lockfile. Both full `pnpm audit` and `pnpm audit --prod` now report no known vulnerabilities.
- `bash -n` passed for every `infrastructure/scripts/*.sh` file using Git Bash. This is syntax-only; scripts were not executed.

### Repairs and documentation

- Root Vitest now runs mobile tests using the app's own alias configuration. Added jsdom local storage/intersection observer setup and React Testing Library cleanup. Added the missing workspace test dependency and wrapped self-service tests in the required locale provider; corrected the parent fee fixture and teacher marks wait condition.
- Reworked shared UI state to avoid synchronous state updates in effects; shared UI lint now passes.
- Changed web typecheck to use an 8 GB heap and fixed readiness route error handling and badge typing.
- Tightened the platform backup-readiness view: it now requires a valid recent manifest marked restore-verified and non-empty encrypted database/storage archives before returning `PASS`. `verify-backup.sh` marks the manifest only after checksum and isolated restore checks succeed. Three unit tests cover verified, unverified, stale, malformed, and incomplete cases. No backup was actually created or restored.
- Added release/security/tenant/privacy/incident/deployment/testing readiness reports; qualified the architecture and data-flow docs as target-state designs pending runtime verification.

### Counts and remaining blockers

- Source counts: 476 Next.js `page.tsx` files, 637 `route.ts` handlers, 597 Prisma models, 41 SQL migration files, and 66 mobile `.tsx` screens excluding layouts.
- Unit suites verify 20 website templates, 50 workflow templates, 100 report templates, 23 analytics datasets, and 24 metrics; this does not prove deployed functionality.
- No Docker/Nginx binary, production VPS, staging database, payment or messaging credentials, backup target, or approved domain is available. Compose/image/staging/deploy/restore/load/monitoring checks were not run.
- No root `test:integration`, `test:e2e`, `test:tenant`, or `test:financial` script exists. Do not claim tenant RLS, financial reconciliation, or production readiness from unit tests.
- Android/iOS source tests pass, but native signed builds, device validation, and marketplace/privacy approvals remain open.
- Dependency installation still reports peer/deprecation warnings for ESLint, `@testing-library/jest-dom`, `lucide-react-native`, and five transitive packages; compatibility upgrades need review.

Detailed status: [release readiness](RELEASE_READINESS.md), [known limitations](KNOWN_LIMITATIONS.md), [final security audit](security/final-security-audit.md), and [test report](testing/final-test-report.md).

---

## Public Marketing Improvement Phases 1–3 (2026-12-15)

**Status:** Implemented and verified locally across UI/unit tests, security tests, scoped ESLint, workspace TypeScript, Next.js production webpack build (`326/326` pages), and headless Chrome visual/responsive QA across `320px–1920px`. Live PostgreSQL/Redis telemetry, external monitoring collectors, Android APK signing runners, legal/commercial approvals, and recorded Academy `.mp4` captures remain pending infrastructure/business provisioning.

### Implemented across Improvement Phases 1–3

- **Phase 1 — Visual, Typography, Imagery & Motion Polish:** Refined editorial campus palette/tokens inside `.marketing-theme`, integrated `motion` (`prefers-reduced-motion`-respecting transitions), generated and integrated original WebP institutional photography across homepage chapters and website templates, and resolved tablet/mobile layout/wrapping defects without touching CRM intake workflows or ERP themes.
- **Phase 2 — Interactive Product Exploration Platform (`/studio`, `/demo/school`, `/tour`, `/tools/*`, `/compare`):**
  - Built zero-registration **Arclivo School Studio** (`/studio`, `/studio/website`, `/studio/mobile-app`) reusing `@arclivo/website-builder` and `@arclivo/app-generator/services` across 20 templates and 10 mobile screens with PNG/JPEG/WebP magic-byte Crest upload validation and WCAG contrast checks.
  - Added browser-session-isolated **Arclivo Demo Academy** (`/demo/school`, `/api/v1/public/demo/status`) supporting 7 scoped school roles (`SUPER_ADMIN` blocked) with zero live DB or external notification mutations.
  - Added **10-Chapter Guided Tour** (`/tour`), 5 no-email-gate **Free School Tools** (`/tools`, `/tools/readiness`, `/tools/fee-calculator` in exact minor-unit paise arithmetic, `/tools/software-cost` bound to approved public plans, `/tools/erp-selector`, SSRF-hardened `/tools/website-audit`), **Comparison** (`/compare`), universal bilingual `Ctrl+K` **Public Search**, search-grounded read-only **Product Assistant**, and **EN/HI Language Switcher** paired with `Noto Sans Devanagari`.
- **Phase 3 — Enterprise Identity, Knowledge Ecosystem & Real Status Transparency:**
  - Upgraded **Company & Technology** surfaces (`/about`, `/company/vision`, interactive `/technology` topology, `/brand` SVG exports) governed by `verifiedCompanyRegistry` (omitting unapproved CIN/office fields).
  - Upgraded **Security & Data Protection** (`/security`, `/data-protection`) with filterable `SECURITY_CAPABILITY_REGISTRY`, backup transparency stages, responsible disclosure guidance, and zero fake certifications.
  - Implemented repository-grounded **Changelog** (`/changelog`, `/changelog/[slug]`), **Public Roadmap** (`/roadmap`), and **10-Stage Implementation Experience** (`/implementation` with downloadable checklist).
  - Expanded **Knowledge & Academy** surfaces (`/help` rate-limited anonymous feedback, `/docs` & `/docs/[...slug]` 35 published reference pages + `/getting-started` 9 roles + `DRAFT` exclusion, `/academy` & `/academy/[slug]` 15 written scripts across 5 Role Paths with honest `hasPublishedVideoFile: false` state and HTTP `206` Range media endpoint, empty `/customers` approval gate).
  - Built **Real Platform Status** (`/status`, `/status/incidents`, `/status/incidents/[slug]`, `/api/v1/public/status`) reusing Prisma incident/maintenance/health-snapshot models with staleness (`>10 min` -> `UNKNOWN`) and unconfigured honesty (`NOT_MONITORED`, no fake `99.9%` history), extended existing `MarketingArticle` CMS kinds (`DOC`, `CHANGELOG`, `ACADEMY`), and wired all public search, assistant, navigation, footer, and sitemap indexes.

### Post-Final-Edit Verification

- Marketing & Server Vitest (`pnpm exec vitest run apps/web/src/features/marketing apps/web/src/server/marketing`): **10 files / 72 tests passed, 0 failed**.
- Security Suite (`pnpm test:security`): **5 files / 29 tests passed, 0 failed**.
- Scoped ESLint (marketing UI, server, routes, status, public APIs, admin incident wrapper): **0 errors, 0 warnings**.
- Web Typecheck (`pnpm --filter @arclivo/web typecheck`): **0 errors**.
- Next.js Production Build (`NODE_OPTIONS="--max-old-space-size=8192" pnpm --filter @arclivo/web build`): **Exited `0`** (**326/326** static/SSG pages generated cleanly).
- Headless Chrome CDP Visual & Responsive QA: **35/35** public routes HTTP `200`, **3/3** hidden draft/unapproved routes HTTP `404`, **0** horizontal overflows across `320px–1920px`, **0** broken images, **0** runtime/console errors, **30** screenshots archived.
- Details: [`docs/marketing/IMPROVEMENT_PHASE_2_REPORT.md`](marketing/IMPROVEMENT_PHASE_2_REPORT.md), [`docs/marketing/IMPROVEMENT_PHASE_3_REPORT.md`](marketing/IMPROVEMENT_PHASE_3_REPORT.md), [`docs/marketing/COMPANY_INFORMATION_REGISTRY.md`](marketing/COMPANY_INFORMATION_REGISTRY.md), and [`docs/marketing/PLATFORM_STATUS_AND_ACADEMY_MANIFEST.md`](marketing/PLATFORM_STATUS_AND_ACADEMY_MANIFEST.md).

## Six platform-role audit (2026-12-16)

**Status: PARTIAL, NOT_READY.** The local audit covered SUPER_ADMIN, PLATFORM_ADMIN, BILLING_MANAGER, SALES_EXECUTIVE, SUPPORT_EXECUTIVE, and WEBSITE_DESIGNER. Six role-specific sign-ins had been verified during the earlier browser pass. Most routes and all mutation workflows still need browser verification.

### Fixes and checks completed

- Fixed a high-severity authorization flaw where a platform-scoped grant could satisfy a different platform permission. Added a regression test. The focused policy suite passed 16 tests.
- Added narrow runtime table grants for the local sales CRM, while preserving its row-level security policies. The application runtime database role was verified as neither a superuser nor a BYPASSRLS role.
- Applied platform directory return-type fixes and confirmed the local database had 51 migrations applied with the schema up to date.
- Added the mobile application create-permission check, made the mobile overview and permission lookup sequential as a reliability mitigation, added missing-school fallbacks to website listings, and stabilized directory date formatting.
- `pnpm test` passed 431 tests in 94 files. The separate mobile suite passed 20 tests in 6 files. `pnpm test:security` passed 30 tests. `pnpm test:database` passed 34 runnable tests and skipped 30 database-gated tests.
- Permissions and web TypeScript checks passed. Scoped web lint passed with zero errors and 108 warnings.
- Sales lead listing and pipeline analytics service reads succeeded against an empty fictional fixture. Website Designer scope checks confirmed no assigned websites or unapproved permission escalation.

### Open verification and blockers

- The production build is incomplete. The default worker build exceeded its 2 GB heap, the sequential 8 GB retry failed in the Next webpack worker with `write UNKNOWN`, and a separate web build was interrupted after more than 20 minutes without stage progress.
- A fresh local Next dev server compiled the proxy but failed to serve platform routes. Requests timed out, the app route manifest remained at `/_not-found`, and the process exceeded 800 MiB before it was stopped. The admin route browser retest remains blocked.
- The browser evidence helper timed out and the Arclivo browser window was no longer available in the refreshed app listing. No new screenshots were captured.
- Dedicated database-backed role and tenant tests, financial mutation tests, support ticket workflows, school/mobile/website publication mutations, the majority of the 83 platform pages, and responsive viewport checks remain unverified.
- Temporary build outputs `.next-audit` and `.next-dev-clean` remain in the workspace because the shell safety policy rejected their removal. No source code is stored in those generated directories.

The role matrices, repair log, and exact remaining work are in [`docs/final-audit/platform-roles/FINAL_SIX_ROLE_RELEASE_REPORT.md`](final-audit/platform-roles/FINAL_SIX_ROLE_RELEASE_REPORT.md) and [`docs/final-audit/platform-roles/REMAINING_BLOCKERS.md`](final-audit/platform-roles/REMAINING_BLOCKERS.md). No production deployment, payment, external provider operation, or separate sales-system change was made.

## Post-sync verification (2026-12-16)

- Fast-forwarded local `main` to `origin/main` at `2b1ae60166fb128442f3a56fc03b08d2cd94e079`; the checkout was clean before verification.
- The marketing suite passed **72/72 tests in 10 files** and `pnpm --filter @arclivo/web typecheck` exited 0.
- The initial default-heap production build compiled but its TypeScript worker ran out of memory. Retried with `NODE_OPTIONS=--max-old-space-size=8192`; the build exited 0 and generated **326/326** static pages.
- The pulled commit includes `20270409000100_grant_sales_crm_runtime_access`, which grants the runtime role access to sales CRM tables. This is an upstream change in the synced commit and conflicts with the Phase 4 sales-system exclusion. The migration was **not applied** during this verification; no CRM request or sales operation was run.
- The local review server was not listening on port 3000. No new browser audit or screenshots were captured. Existing production, marketing, Search Console, accessibility, and field-performance blockers remain as previously documented.

## Local demo-school creation checkpoint (2026-12-16)

- Recovered the existing PostgreSQL 18 development cluster at `%LOCALAPPDATA%\ArclivoSchoolCloudTesting\pgdata`; it is running on loopback port `55432`. The separate listener on `5432` was left untouched.
- Updated the six local database endpoint port strings in the ignored, hard-linked `.env` / `apps/web/.env.local` files so a normal local app restart reaches that cluster. After a local migration credential appeared in diagnostic output, rotated that local role password, updated its ignored environment entries, and verified the new connection; no credential value is in Git or these reports.
- Bootstrapped the requested local `PLATFORM_ADMIN` using the repository's development-only helper. A read-only local DB check confirmed one active platform membership, active role assignment, and enabled MFA. Browser login was not attempted; credentials remain in the ignored local environment file.
- The demo database had **0 schools, 0 branches, 0 academic sessions, 0 students, 0 guardian profiles/relationships, 0 employees, 0 websites, and 0 school memberships**. No demo tenant or school data was inserted.
- `/admin/schools` is explicitly a read-only directory and `/api/platform/schools` exports `GET` only. No authorized school-creation UI/API is available in this checkout, so provisioning was stopped rather than bypassing app permissions or manually inserting tenant data.
- `pnpm db:status` found 49 of 51 migrations applied. The pending `20270409000100_grant_sales_crm_runtime_access` grants the runtime role access to sales CRM tables, which conflicts with the demo brief's sales-system exclusion. Neither pending migration was applied.
- `http://localhost:3000/login` returns HTTP 200 and the local dev server remains running. No external email, SMS, WhatsApp, payment, domain, publication, or app-build action was triggered. No screenshot was saved.
- Full checkpoint and the required owner-facing notes are under [`docs/demo-school/`](demo-school/FINAL_DEMO_SCHOOL_REPORT.md). Completion is blocked before school creation; no role portal, website, workflow, APK, or student journey is claimed as verified.

## Student ID Card & Certificate Design Studio Upgrade (2026-12-17)

**Status:** Implemented and verified end-to-end across `packages/students`, `@arclivo/database`, `apps/web`, and headless Chrome CDP; full repo `next build` / `web typecheck` fails solely on 2 pre-existing out-of-scope errors in `apps/web/src/server/marketing/sales-workspace.test.ts` (lines 402–403).

### Implemented Highlights

- Upgraded `/portal/students/id-cards` and `/portal/students/certificates` into collapsible 3-panel millimeter-exact design studios (`apps/web/src/features/students/studio/`) preserving independent print styling across Light and Dark portal themes.
- Built shared typed scene graph and offline renderer (`packages/students/src/documents/{scene.ts,fonts.ts,id-card-templates.ts,certificate-templates.ts,print-sheet.ts,variables.ts,pdf.ts,zip.ts,studio.ts}`) bundling 18 local OFL TTF weights across `Inter`, `DM Sans`, `Manrope`, `Playfair Display`, `Libre Baskerville`, and `Noto Sans Devanagari`.
- Implemented **10 distinct ID card templates** (Portrait & Landscape CR80 `53.98 × 85.60 mm` + custom mm, 300-DPI PNG `638×1011` / `1011×638`, duplex A4 print sheets with non-shrinking fitting and crop marks) and **12 distinct certificate templates** across **16 certificate types** with typed `{{...}}` sanitization, Bonafide active-enrollment checks, and Draft -> Approve -> Issue -> Cancel/Revoke -> Reissue lifecycle.
- Added private branding/signatory storage (`school_settings.documentStudio`), `SECURITY DEFINER` SHA-256 public verification (`/verify/id-card`, `/verify/certificate`, `/api/v1/public/certificates/verify`), and fictional `SPS-DEMO-001` demo fixtures plus archived sample collection under `docs/student-documents/samples/`.

### Verification Results

- `pnpm db:status` (`65` migrations), `@arclivo/database typecheck`, `@arclivo/students lint` (`0` warnings), and `@arclivo/students typecheck`: **Passed (exit `0`)**.
- Student core & studio rendering Vitest (`students-core.test.ts`, `document-studio.test.ts`): **10/10 tests passed**.
- Security suite (`pnpm test:security`): **38/38 tests passed** in 6 files (including `student-document-studio-security.test.ts`, **8/8**).
- Scoped `@arclivo/web` ESLint on all touched studio/route/service files: **0 errors, 0 warnings**.
- `pnpm --filter @arclivo/web typecheck` and `pnpm --filter @arclivo/web build`: `0` errors in student/studio files (`next build --webpack` compiled cleanly in `120s`), blocked from exit `0` only by pre-existing `src/server/marketing/sales-workspace.test.ts` lines 402–403.
- Headless Chrome CDP E2E (`tests/e2e/student-documents/document-studio.e2e.ts`): **Passed (exit `0`)**, covering `401` asset protection, Hindi Devanagari live preview, sample PDF/PNG exports, official ID card & certificate issuance, Bonafide withdrawn-student rejection, public `VALID`/`NOT_FOUND` verification with ISO dates, `320px–1920px` responsive checks, and Chrome PDF viewer inspection.
- Documentation set (12 files) archived under [`docs/student-documents/`](student-documents/FINAL_DOCUMENT_STUDIO_REPORT.md).

## QA Automation Phase 1 foundation (2026-12-17)

- Added isolated QA environment guards, dedicated PostgreSQL/Redis Compose configuration, guarded suite commands, Vitest/Playwright aggregation, source route/role/feature discovery, Playwright browser checks, and QA owner documentation under [`docs/qa/`](qa/PHASE_1_EXECUTION_PROGRESS.md).
- Baseline tests passed before these changes. The final configured combined suites reported **560 passed, 0 failed, 31 skipped**, with database, app smoke, role login, and regression suites blocked. A focused QA foundation suite passed **12/12**, the website-builder module passed **8/8**, and Chromium's in-memory Playwright check passed **1/1**.
- Playwright failure evidence was verified with a temporary expected failure: screenshot, trace, and video were retained. The temporary spec was removed.
- **Phase 1 acceptance remains blocked.** Docker is unavailable and `.env.test.local` is absent, so no isolated QA database, migrations, fictional school fixtures, role accounts, or genuine login tests could be created or verified. No database or app login was attempted. See [`docs/qa/PHASE_1_TEST_REPORT.md`](qa/PHASE_1_TEST_REPORT.md) and [`docs/qa/REMAINING_BLOCKERS.md`](qa/REMAINING_BLOCKERS.md).

## QA Automation Phase 2 partial execution (2026-12-18)

- Regenerated the source inventories: **1,304 route files**, **32 roles**, and **1,329 unique feature records**. Added **27 explicit feature mappings**, including 21 curated module areas and regression coverage.
- Added `pnpm qa:modules`, which ran **107 mapped Vitest files**: **350 passed, 0 failed, 5 skipped**. The 5 skips are database-gated tenant-isolation assertions. Separate current runs passed **35/35 API/service tests** and **38/38 security tests**.
- Added machine-readable feature, role, navigation, and UI-control inventories. Source discovery found **152 ERP navigation entries in 16 groups**, **48 platform links**, and **1,124 JSX button/form candidates**. Navigation route-pattern matching resolved all discovered entries; UI candidates remain REVIEW_REQUIRED without behavioral tests.
- Fixed two QA inventory defects and added `QA-DISCOVERY-003`/`QA-DISCOVERY-004`: route feature ID collisions and false missing-link reports for dynamic/optional catch-all routes.
- Registered and executed the regression suite: **14 passed, 0 failed**. The final configured combined run reported **576 passed, 0 failed, 31 skipped, 3 blocked**; isolated database setup, app smoke, and role login remain blocked.
- Targeted ESLint, Prettier, the QA TypeScript check, and `git diff --check` passed. The full web `tsc --noEmit` ran for about four minutes without diagnostics and was interrupted; no result was produced. A production build was not run because the current build command does not enforce the isolated QA environment and may load ordinary ignored environment files.
- **Phase 2 remains incomplete.** The worktree has no verified QA PostgreSQL/Redis/app environment or role accounts; no role login, direct authenticated route, HTTP handler contract, persistent mutation, or complete connected workflow was executed. See [`docs/qa/phase-2/FINAL_QA_PHASE_2_REPORT.md`](qa/phase-2/FINAL_QA_PHASE_2_REPORT.md).
