# QA Control Center architecture

## Status

Phase 4 is **PARTIAL**. The Super Admin console, fixed Vitest profiles, persistent QA run records, queue worker, sanitized result ingestion, coverage views, bug register, repair prompt generator, artifact access, and release reports are implemented. The local QA environment is not configured in this checkout, so no run has executed and the migration has not been applied.

## Request flow

1. `/admin/qa` and its section routes resolve a verified platform actor and require `platform.qa.view`.
2. Every `/api/platform/qa/*` route resolves the actor again. Mutating operations also require `platform.qa.manage`.
3. Run creation accepts only an ID from `profile-registry.ts` and a UUID idempotency key. It records the run and audit event, then adds a small run ID and owner identity to the dedicated `arclivo-qa-control-runs` BullMQ queue.
4. A separate worker with concurrency one verifies its explicit non-production configuration, then repeats database-role, Redis, loopback application, and storage checks before starting Vitest.
5. Vitest runs as a child process using a fixed config and reporter. The reporter writes sanitized JSONL events; the worker persists test results and progress, scans only the run artifact directory, hashes supported PDF/PNG artifacts, and stores controlled artifact identifiers.
6. Dashboard summaries derive from persisted run and result rows. Missing evidence stays unverified. Release reports retain the current build revision and gate evidence.

## Persistence and isolation

The additive Prisma migration creates QA tables with platform-membership row security. The migration is not applied by this work. The dashboard can display sanitized QA data in the production Super Admin application, as allowed by the brief; test child processes receive only the dedicated QA database, QA Redis, local QA application target, and `storage/qa` path. Production execution is rejected by the worker. The test profiles currently execute source suites and do not authenticate against or mutate the live application.

No browser automation is configured in this repository. The visual profile runs registered visual QA source checks; it does not claim screenshot comparison. Website screenshots, cross-browser behavior, page-level accessibility scans, physical devices, payment sandboxes, and mock notification delivery remain unverified.

## Reliability controls

- Queue concurrency: 1; total queued and active run ceiling: 10.
- A profile cannot have two queued or active runs at once.
- Run creation is idempotent; retry creates a linked child run and is limited to two retries.
- Worker progress is persisted as sequenced events. Event reads are bounded to 100 per request.
- Cancellation sends SIGINT to the test process, preserves reported results, and records cancellation. Worker shutdown requests an orderly stop, then escalates after 10 seconds.
- Execution timeout is bounded by profile estimate plus five minutes, with a 30-minute ceiling.
- Worker logs do not include connection URLs or raw exception text.
- Artifacts are limited to PDF and PNG, scanned only below the run directory, bounded to 32 MiB per file and 128 MiB total, and integrity-checked before preview.

## Authorization

The default `SUPER_ADMIN` role receives `platform.qa.view` and `platform.qa.manage`. The `Quality Assurance` nav group and each app route require view permission. Run, cancel, retry, bug write, and release report creation require manage permission. Database tables enforce platform membership context using the existing transaction helper and RLS policy.
