# Operations Testing

## Automated checks run

- `pnpm --filter @arclivo/operations exec tsc --noEmit` — domain package type-check.
- `@arclivo/operations` TypeScript check and Vitest run — passed, 11 tests.
- Combined notification, library, and operations Vitest suites — 31 tests passed.
- Prisma `validate` and `generate` use a process-local placeholder `DATABASE_MIGRATION_URL`; no live database is contacted.
- `git diff --check` checks patch whitespace.
- Procurement return domain validation passes in `operations-core.test.ts`, covering unique receipt-line entries and positive quantities. The server workflow uses receipt-line locks, accepted-quantity caps, separate decision permission, and same-transaction inventory ledger posting. Database-backed lifecycle and concurrency checks remain outstanding.
- Transport document schema checks cover supported categories and issue/expiry date ordering. Vehicle document APIs and portal review controls use branch-filtered vehicle access and private active FileAsset references. Appointment lifecycle tests cover reasoned cancellation and terminal status rules. The 14 operations integrity tests pass; PostgreSQL runtime authorization and file download tests remain outstanding.

## Outstanding checks

`TENANT_TEST_DATABASE_URL` is not configured, so the PostgreSQL RLS test is skipped. No migration was applied and no transaction/concurrency or API/browser end-to-end run was performed. After regenerating the Prisma Client, the web type-check exits with 430 project diagnostics; no Phase 24 operations service, portal component, purchase-return API, or dashboard provider diagnostic was found. The permissions type-check has three unrelated diagnostics. Focused Prettier checks pass for the new routes, procurement domain schema, tests, and docs. ESLint crashes in the repository configuration before linting. The production build exits with 69 Turbopack errors from existing application files, including a client chunk error for `node:fs/promises` in the attendance playground. These checks are not considered passes.

Required next integration coverage includes branch and tenant boundaries, simultaneous library issuance, transport capacity, overlapping hostel beds, inventory issue/transfer/stocktake races, procurement duplicate/partial receipts, visitor pass expiry, guardian pickup authorization, and finance/notification integration. Never reset a database to obtain a test fixture.
