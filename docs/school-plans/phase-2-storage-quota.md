# Phase 2 school storage rules

The [shared writer](../../apps/web/src/server/school/storage-quota.ts) checks storage inside the same tenant or platform transaction as the file metadata. The existing plan version supplies the allowance. No database migration, new price, payment workflow or client configuration is needed.

## Allowance

| School state | New storage |
| --- | --- |
| Current paid period, valid trial or current grace period | Use the plan's `limits.storageBytes` in bytes. Zero blocks growth. Explicit null means unlimited. |
| Eligible subscription with a missing or invalid limit | Reject growth with `STORAGE_LIMIT_UNKNOWN`. Check existing plans before rollout. |
| Pending, past due, expired, suspended, cancelled or outside the eligible dates | Reject growth. |
| No subscription history | Preserve legacy access without a subscription quota. Module permissions and file size rules still apply. |

Before enabling this version for customers, check for plans missing storage limits and schools without a subscription. The previous fixed LMS ceiling no longer applies. Unassigned schools require a plan for a finite allowance. These rules do not grant access to a module, change a subscription or delete existing files when a limit decreases.

## Accounting and writes

- The server sums ACTIVE and UPLOADING file assets across the school's branches, including school-linked support and platform documents. It adds unexpired RESERVED storage holds. The same object referenced by several records counts once. Deleted and quarantined assets do not count. Actual disk use can differ.
- The PostgreSQL transaction lock is per school and resource. Reads happen after acquiring the lock at the application's default READ COMMITTED isolation. Each caller must register its FileAsset rows in that transaction before starting the next write. Submit multiple outputs together, including PDF and PNG pairs.
- Website media replacements use a new storage key and charge only positive growth. A smaller replacement is allowed even when the school is over quota, subject to normal access. The old file is retired after commit. Platform documents that preserve version history count each retained file. The [transaction helper](../../packages/database/src/tenant/file-transaction.ts) removes newly created files on rollback. Bulk document generation also cleans up failed student savepoints.
- Student and employee roster exports already return download data. They no longer create untracked archive copies. Existing exports are untouched.
- Database lookup failures stop the write. Process crashes and failed filesystem cleanup can leave orphan files. Disk reconciliation, physical capacity monitoring and production rollout remain in Phase 5.

## Verification

Run `pnpm exec vitest run tests/qa/school-storage.test.ts` from the repository root for quota decisions and temporary filesystem tests.

For a real concurrency test, set `SCHOOL_STORAGE_QA_URL` to a disposable local PostgreSQL database named `school_storage_qa` with schema creation permission. Run `pnpm exec vitest run tests/qa/school-storage.integration.test.ts`. It creates a unique schema with small fixture tables, runs the real Prisma transaction wrapper and removes the schema and temporary files. The test skips when the variable is absent. It covers competing uploads, an exact fill, a one-byte overage, a second school, reservation expiry, deleted and in-flight files, and rollback. It does not test the full production schema or its row security policies.
