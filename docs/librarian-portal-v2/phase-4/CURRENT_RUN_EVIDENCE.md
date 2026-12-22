# Current Phase 4 evidence

## Verdict

**Phase 4 — PARTIAL. Release readiness — NOT READY.** This report describes the latest local verification session. Earlier Phase reports remain historical evidence.

## Source inventory

The latest source scan found 17 Librarian website routes, 31 library API route files, 11 mobile screens, 139 web control candidates, and 65 mobile control candidates. The generated matrix contains 66 feature rows. Route and control discovery is not evidence of successful rendering or behavior. The current session executed zero authenticated route/API interactions and zero DB mutations.

| Scope | Current result |
|---|---|
| Focused Librarian source suite | PASS — 8 files, 49 tests |
| Complete mobile source suite | PASS — 23 files, 98 tests |
| Mobile TypeScript | PASS |
| Library package TypeScript | PASS |
| Changed web/server ESLint files | PASS |
| Full web TypeScript | BLOCKED — process reached its bounded 1,400 MB heap without outputting diagnostics |
| Web production build | NOT RUN |
| QA database and Redis setup | BLOCKED — `pnpm qa:setup` reported 0 passed, 0 failed, 1 blocked when Docker Desktop Engine could not be reached |
| Guarded mobile ERP integration | BLOCKED — QA database identity check returned PostgreSQL `ECONNREFUSED` before login or fixture setup |
| Prisma schema validation | PASS — schema valid with existing `SetNull` referential-action warnings |
| Android native build and install | BLOCKED — no SDK, ADB, or emulator found and no current-run APK produced |
| iPhone Safari/PWA runtime | NOT TESTED |

The first full mobile run could not resolve the declared `qrcode@1.5.4` package through a missing local workspace link. An offline frozen-lockfile install restored local links without changing the manifest or lockfile. The rerun passed all 98 tests.

## Fix and evidence

The dashboard previously derived current-day counts from UTC. That could produce a shifted “today” count for a school whose local date differed from UTC. `getSchoolDayBoundaries` now resolves timestamp and date-only calendar bounds separately from `School.defaultTimezone`. Focused regression coverage verifies Asia/Kolkata, New York's 23-hour DST date, and invalid timezone input. The focused profile passed after the fix. A live DB dashboard retest is blocked.

## Commands and report artifacts

- `pnpm qa:discover` — PASS. The repository-wide discovery command found 1,443 web page/API route files, 32 role definitions, 217 test files, and 1,468 feature records.
- `node scripts/qa/librarian-phase4-inventory.mjs` — PASS. Writes the [feature matrix](02_COMPLETE_FEATURE_INVENTORY.csv), [website matrix](03_WEBSITE_ROUTE_AND_CONTROL_MATRIX.csv), and [mobile matrix](04_MOBILE_ROUTE_AND_CONTROL_MATRIX.csv).
- `pnpm qa:mobile:integration --library-desk-only` — BLOCKED by the QA identity guard with PostgreSQL `ECONNREFUSED`, before login or fixture setup.
- `pnpm --filter @arclivo/database validate` with a disposable placeholder URL — PASS. Prisma validated the schema without connecting to a database and reported existing `SetNull` referential-action warnings.
- `pnpm exec vitest run --config vitest.librarian.config.ts --maxWorkers=1 --pool=threads` — PASS, 8 files and 49 tests.
- `pnpm --filter @arclivo/mobile exec vitest run --config vitest.config.ts --maxWorkers=1 --pool=threads` — PASS, 23 files and 98 tests.
- `pnpm --filter @arclivo/mobile typecheck` and `pnpm exec tsc --noEmit -p packages/library/tsconfig.json` — PASS.
- The changed library and QA server files passed targeted ESLint.
- `pnpm qa:setup` — BLOCKED before migration and seed because the Docker API socket was unavailable.

## Data and application protection

The guarded QA setup stopped before database or fixture mutation. No current-run production database access or mutation was made. No external notification, payment, or publication was run. The working changes are confined to the library domain/dashboard, QA profile mapping, source inventory tooling, and Phase 4 QA documentation. Earlier local mobile screenshot artifacts were preserved. The separate sales app and unrelated portals were not edited.

## Remaining gates

Start the isolated QA Engine, prove database marker and restricted credentials, and rerun authenticated Librarian API and browser journeys with fictional accounts. Then verify role and branch denials, Student/Parent data read-back, finance scope, export data, accessibility, and mobile sync. Run the full web build after the workstation has enough memory. Verify native Android and Safari/PWA behavior with available test hardware.
