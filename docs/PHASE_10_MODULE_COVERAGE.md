# Phase 10 Module Coverage

Status meanings follow the Phase 10 acceptance list. **Implemented but unverified** means source and some automated checks exist, while acceptance-level functional evidence is missing.

| Phase | Module | Status | Evidence | Main gap |
| --- | --- | --- | --- | --- |
| 1 | Admin dashboard and platform roles | IMPLEMENTED BUT UNVERIFIED | Full test suite and role/policy tests passed; Admin remains a web route in source. | Authenticated login, recovery, search, exports, session and browser workflows. |
| 2 | School management | IMPLEMENTED BUT UNVERIFIED | Full test suite passed; onboarding/provisioning code and tests exist. | Create-to-activation, subscription update and tenant isolation against disposable PostgreSQL. |
| 3 | Subscription and billing | IMPLEMENTED BUT UNVERIFIED | Billing tests, commission calculation tests and Prisma schema validation passed. | Sandbox checkout, payment evidence/approval, invoice/receipt PDFs, persisted payment and refund ledger. |
| 4 | Sales Partner website and PWA | IMPLEMENTED BUT UNVERIFIED | Route discovery, permission tests, partner source, separate PWA route files and in-memory browser check. | Authenticated desktop/PWA workflow, WebKit, install/update/offline and cross-partner isolation. |
| 5 | Commission and wallet | IMPLEMENTED BUT UNVERIFIED | Deterministic calculation suite passed, including first, renewal, five-year, cohort, installment and partial-refund math. | Journal balance, holding period, payout, concurrent reservations and wallet-to-ledger reconciliation. |
| 6 | Website builder and applications | IMPLEMENTED BUT UNVERIFIED | Builder and mobile config source/tests exist; three distinct Expo app identities resolved. | Connected publication, school routing, QR/download artifact and three branded APK verification. |
| 7 | Support and communication | IMPLEMENTED BUT UNVERIFIED | Support/communication source and automated suites passed. | Persisted ticket lifecycle and isolated adapters, retry/idempotency and consent verification. |
| 8 | Company finance | IMPLEMENTED BUT UNVERIFIED | Finance source and automated suites passed. | Classified accounting fixtures, revenue recognition, balance sheet and source-to-report reconciliation. |
| 9 | System and security | IMPLEMENTED BUT UNVERIFIED | System-control source, role tests and schema validation passed. | Live RLS/settings, monitoring collection, backup schedule, restore, maintenance scope and audit verification. |
| 10 | Final integration | BLOCKED | Static discovery, unit suites and one in-memory Chromium check completed. | QA services unavailable; no integrated business journey, database migration, browser QA or restore. |

## Inventory limits

`pnpm qa:discover` reported 1,767 page/API routes, 28 supported role identifiers, 260 test files and 1,792 feature records. These are source-discovery totals, not a claim that every route, feature or control was exercised. The detailed source route, role, feature and test inventories are in `docs/qa/`.

## Cross-cutting gaps

- All 22 Phase 1–9 migration folders listed in `phase-10-readiness-inventory.md` require comparison with an isolated database ledger; no live ledger was inspected.
- Root lint passed with 0 errors and 134 warnings. Web production build/type-check passed before latest upstream integration; post-rebase type-check needs fresh Prisma generation and the rebased tree still needs a new build. Migration reconciliation and integrated database journeys remain open.
- No supported fixture loader/accounts were provisioned; authenticated role matrix and complete business journey remain open.
- No controlled backup/restore or physical iPhone installation evidence exists for this run.
