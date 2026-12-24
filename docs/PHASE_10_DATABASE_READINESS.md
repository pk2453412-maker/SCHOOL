# Phase 10 Database Readiness

## Result: BLOCKED

Prisma schema validation passed, but database readiness is **not verified**. The isolated QA configuration targets a disposable local PostgreSQL database named `arclivo_qa` on loopback port `55433`, with Redis on loopback port `56380` and DB 15. `pnpm qa:setup` could not start these services because Docker Desktop's Linux daemon pipe was unavailable. The local default PostgreSQL port was closed as well.

## Completed evidence

- `pnpm db:validate` passed and reported seven SetNull referential-action warnings. Those warnings require review; validation is not migration execution.
- Prisma config checks `QA_ENVIRONMENT=isolated-test` so QA uses the provided isolated env rather than loading root `.env`.
- The QA setup command attempted only the dedicated QA services and stopped before migrations or seeding.
- A read-only migration-history script using the root Prisma environment failed to connect on port `5432`; it did not change a database.
- Prisma client generation did not return a completion result. The pre-rebase web type-check/build passed; the post-rebase type-check reports missing Inventory Manager members in the local generated client. Fresh generation and migration compatibility remain unverified.

## Migration inventory

The 22 workspace folders listed under “Pending database migrations” in [the readiness inventory](phase-10-readiness-inventory.md) remain pending **reconciliation**. This wording does not assert database state: the migration ledger was unavailable. Compare the target disposable QA ledger with the folder list first. Preserve previously deployed migration history and use additive forward fixes. Do not apply these migrations to production as part of QA.

## Required isolated sequence

1. Start only the isolated `arclivo-qa` PostgreSQL and Redis services using `.env.test.local`.
2. Run `pnpm qa:isolation:verify`; stop if the database identity, loopback endpoint, or isolation markers fail.
3. Record PostgreSQL version, database identity and current `_prisma_migrations` ledger without modifying it.
4. Compare the ledger with migration folders, inspect ordering/checksums, then apply reviewed migrations only to the disposable QA DB.
5. Run Prisma generation, schema/client consistency checks, foreign key/unique/index checks and the database suite against QA URLs only.
6. Provision deterministic fictional fixtures using a supported idempotent fixture loader; current QA CLI states that no isolated fixture loader/accounts are provisioned.
7. Exercise school/partner isolation, transaction rollback, payment idempotency, ledger balance, concurrent withdrawals and role compatibility.
8. Create a backup, restore it into a separate disposable recovery database, and compare representative counts and relationships.

Do not use `pnpm db:migrate` in production; it is a development migration workflow. Deployment uses the repository's dedicated migrator and `pnpm --filter @arclivo/database migrate:deploy` only after reviewed, expand-compatible migrations and backup/preflight checks.

## Release gate

Fresh database creation, upgrade compatibility, ledger order, RLS, transaction consistency, historical preservation, tenant boundaries and backup recovery are all **BLOCKED / NOT VERIFIED**. No migration was run in this Phase 10 session.
