# Database testing

The database test suite contains pure validation/unit tests and conditional
PostgreSQL integration tests. Integration tests skip unless explicitly
configured; skipping is not a passing RLS result.

## Test databases and roles

- `TENANT_TEST_DATABASE_URL` must point to a dedicated migrated test database
  using a login that is a member of `arclivo_app` and has no table ownership,
  superuser, or `BYPASSRLS` privileges.
- `PLATFORM_TEST_DATABASE_URL` must point to a separate disposable test
  database using the restricted `arclivo_platform_admin` login. Its concurrent
  provisioning test uses one stable idempotency key and leaves one
  repeatable fixture school plus its audit record in that test database.
- Do not point either variable to production or a developer database with
  valuable data. The tests do not reset or truncate databases.

Run source/unit and configured integration tests with:

```powershell
pnpm test:database
```

The tenant suite checks missing-context denial, cross-school reads/updates/
deletes, restricted role flags and memberships, table ownership, local-context
rollback/concurrency, composite foreign keys, duplicate school codes/domains,
one primary branch/current session, and concurrent number allocation.
Provisioning tests check transactional rollback, retries, initialized feature
entitlements, and concurrent idempotency. Cache, filesystem, domain, and
website-content tests cover their respective isolation/input boundaries.

## Verification state

This environment has no Docker, PostgreSQL client, database listener, or Redis
listener. The required runtime-role integration tests, migration execution,
PostgreSQL connectivity, and Redis connectivity have therefore not run.
`npm test` also cannot collect this workspace's tests because installed
dependencies are missing (`jsdom` and `@testing-library/jest-dom`). See
`docs/DEVELOPMENT_PROGRESS.md` for exact current blockers.
