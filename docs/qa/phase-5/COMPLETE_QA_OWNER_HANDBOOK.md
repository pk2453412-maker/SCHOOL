# QA owner handbook

## Daily review

1. Sign in to the platform as an authorized Super Admin and open `/admin/qa`.
2. Check the environment badge and latest tested build. `VERIFIED` must refer to a fresh isolation attestation; a code change plan by itself is not test evidence.
3. Use `/admin/qa/code-changes` to inspect changed files, modules, dependencies, selected profiles and unavailable suites. Queue only listed profiles after isolation verifies.
4. Follow progress on the overview and open `/admin/qa/test-runs` or `/admin/qa/history` for results.
5. Review `/admin/qa/regressions`, `/admin/qa/bugs`, and `/admin/qa/quality-trends`. Empty history and insufficient data are expected until executions are persisted.
6. Review the generated artifact links for supported PDFs/PNGs. They are not proof of print or QR quality.
7. Use `/admin/qa/repair-workflow` to review a bug and generate a prompt. Copy it into the normal source review workflow; the QA UI does not edit code.
8. Check `/admin/qa/schedules` and `/admin/qa/notifications` for scheduled jobs and alerts.
9. Complete `/admin/qa/manual-verification` for applicable release requirements and attach sanitized evidence.
10. Open `/admin/qa/quality-gates`, create a release report, and obtain an authorized explicit review only after every mandatory gate is passing for that exact revision.

## Setup (isolated development only)

1. Create a disposable local PostgreSQL database whose name includes `qa` or `test`, with a restricted runtime account; set a separate migration URL with migration privileges.
2. Create a dedicated local Redis logical DB from 1 through 15. It must not match the application Redis URL.
3. Run an isolated local QA app and prepare repository-local `storage/qa`.
4. In the isolated QA process only, configure `ARCLIVO_QA_ENABLED=true`, `ARCLIVO_QA_DATABASE_URL`, `ARCLIVO_QA_QUEUE_REDIS_URL`, `QA_BASE_URL`, and `STORAGE_ROOT=storage/qa`. Set `DATABASE_URL` to the same restricted QA runtime database. Set `DATABASE_MIGRATION_URL` to a QA-only migration account only for migration commands; never use a production or customer URL. Keep the application `REDIS_URL` separate from the QA queue Redis. Do not copy production secrets.
5. Run `pnpm qa:isolation:verify`; inspect only its success/failure state and fresh attestation. Never use production, shared staging, real schools, or live external services.
6. Apply `pnpm db:migrate:deploy` only after verifying the process's migration URL is the disposable QA database. Seed only fictional fixtures.
7. Start `pnpm qa:worker` in the isolated non-production process with `ARCLIVO_QA_WORKER_ENABLED=true`.
8. Open the isolated app as a test-only Super Admin and verify the badge is `VERIFIED` before queueing.

See [Phase 4 worker setup](../phase-4/QA_WORKER_SETUP.md) for the precise environment contract. This checkout does not have this environment configured.

## Useful commands

| Command                                     | Function                                                                      |
| ------------------------------------------- | ----------------------------------------------------------------------------- |
| `pnpm qa:changed -- --level CHANGED_MODULE` | Plan current Git changes; does not run tests                                  |
| `pnpm qa:control:test`                      | Self-tests for selected Control Center pure logic                             |
| `pnpm qa:visual:check`                      | Visual registry/source infrastructure checks                                  |
| `pnpm qa:documents`                         | Existing fictional student document structural checks                         |
| `pnpm qa:templates`                         | Website builder package tests                                                 |
| `pnpm qa:accessibility:source`              | Existing source accessibility checks                                          |
| `pnpm qa:isolation:verify`                  | Verify isolated database/Redis/app/storage; only run in configured QA process |
| `pnpm qa:worker`                            | Start the dedicated worker; requires verified isolation configuration         |
| `pnpm db:validate`                          | Validate Prisma schema                                                        |
| `pnpm db:generate`                          | Generate Prisma client                                                        |
| `pnpm db:migrate:deploy`                    | Apply migrations to the configured database; QA only for this workflow        |

No `qa:full`, `qa:roles`, or `qa:release` command is claimed. No placeholder command reports success.

## Reports and interruptions

Run-level statuses and sanitized event history are at `/admin/qa/test-runs` and `/admin/qa/history`; bug evidence is at `/admin/qa/bugs`; report JSON can be exported from Control Center pages. After interruption, inspect the last persisted status and worker heartbeat before retrying. A stale run is marked interrupted to avoid duplicate execution. Retry is bounded and creates a linked run; it does not rewrite the prior result.

If Redis is lost, review schedules and re-enable them to re-register scheduler entries; automatic reconciliation is not implemented. If isolation is missing or expired, stop and fix the QA-only environment before starting again.

## Known acceptance limits

No Playwright execution, full role/ERP functional suite, disposable migration run, all-document validation, physical device/print test, signed APK verification, external sandbox configuration, CI status ingestion, or production acceptance has been demonstrated. Keep these gaps visible in release review.
