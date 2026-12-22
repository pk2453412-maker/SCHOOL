# Automated regression

## Latest run — current evidence

The fixed Librarian source profile passed **8 files and 49 tests**. The full mobile source suite passed **23 files and 98 tests**, and the mobile and library-package TypeScript checks passed. Targeted ESLint passed for changed web/server files. These results supersede prior test totals when describing the latest run.

QA Compose could not connect to Docker Desktop Engine. Setup recorded **0 passed, 0 failed, 1 blocked** and stopped before migration or fixture seed. No current authenticated API or browser interaction was run. A full web TypeScript check stopped at a 1,400 MB heap limit without diagnostics. A full web build was not run.

- `pnpm qa:discover` — PASS, refreshed 1,443 web route files, 32 role records, 217 test files, and 1,468 feature records.
- `node scripts/qa/librarian-phase4-inventory.mjs` — PASS, 17 website routes, 31 library APIs, 11 mobile screens, and 204 source control candidates.
- `pnpm qa:mobile:integration --library-desk-only` — BLOCKED at the QA identity guard with PostgreSQL `ECONNREFUSED`, before authentication or fixture setup.
- `pnpm --filter @arclivo/database validate` — PASS. Prisma validated the schema with a disposable placeholder URL and did not connect. Existing schema warnings remain for `SetNull` relations whose referenced fields are required.
- See [current-run evidence](CURRENT_RUN_EVIDENCE.md) for exact status and release gaps.

- Mobile lint and TypeScript passed. **98 mobile tests in 23 files** passed.
- Focused Phase 1 and 2 library, barcode, connected portal, notification and white-label checks passed. **56 tests in 9 files** passed.
- The connected test runner uses the isolated database marker plus an authenticated QA-origin challenge. See its structured results for device-independent ERP coverage.
- `expo install --check` found shared dependency versions outside Expo CLI's recommended ranges.
- Coverage instrumentation and exhaustive control execution did not run. Use the source route/control inventories and the browser observations for measured route coverage.
