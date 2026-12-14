# Final Test Report

**Checkpoint:** 2026-12-13 (Asia/Kolkata). Test results below are commands run in this workspace, not staging or production evidence.

| Command                          | Result                                                                                                                                                                                                     |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile` | Passed against the final lockfile.                                                                                                                                                                         |
| `pnpm test`                      | 77 files / 332 tests passed; 18 files / 29 tests skipped. The root script then ran the mobile project separately: 5 files / 17 tests passed.                                                               |
| `pnpm test:security`             | 5 files / 28 tests passed.                                                                                                                                                                                 |
| `pnpm test:database`             | 7 files / 33 tests passed; 18 files / 29 database-backed tests skipped without `TENANT_TEST_DATABASE_URL`.                                                                                                 |
| Backup readiness unit tests      | 1 file / 3 tests passed; verifies unverified, stale, malformed, and incomplete backups are not reported healthy.                                                                                           |
| `pnpm db:validate`               | Passed; schema valid with five referential-action warnings. Used a process-local placeholder migration URL; no DB connection.                                                                              |
| `pnpm typecheck`                 | Passed; all 27 Turbo tasks passed after setting an 8 GB heap for the web TypeScript process and fixing five errors in `/admin/readiness`. Prisma Client generated successfully; no migration or DB access. |
| `pnpm --filter @arclivo/ui lint` | Passed with four existing warnings.                                                                                                                                                                        |
| `pnpm lint`                      | Failed in `@arclivo/web` with 463 errors and 98 warnings (561 findings).                                                                                                                                   |
| `pnpm audit --prod`              | Initially found 1 high and 5 moderate advisories; after patched-range overrides and lockfile refresh, reports no known vulnerabilities.                                                                    |
| `pnpm build`                     | Passed; Next compiled and typechecked the web app and generated all 216 static pages. Turbo reports a non-blocking missing-output warning for the worker `build` task (`tsc --noEmit`).                    |

Root package scripts for `test:integration`, `test:e2e`, `test:tenant`, and `test:financial` do not exist. Passing unit tests do not replace those missing release suites. No browser automation, database migration application, staging deployment, or live provider test is claimed.
