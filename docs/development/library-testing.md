# Library Catalog and Circulation Testing

## Focused commands

```powershell
Push-Location packages\library
try { ..\..\node_modules\.bin\vitest.cmd run --config vitest.config.ts }
finally { Pop-Location }

$env:DATABASE_MIGRATION_URL = "postgresql://validate:validate@localhost:5432/validate"
packages\database\node_modules\.bin\prisma.cmd validate --config packages\database\prisma.config.ts

node_modules\.bin\prettier.cmd --check apps\web\src\server\library apps\web\src\app\api\v1\school\library packages\library\src packages\library\tests\library-core.test.ts
```

The placeholder Prisma URL is used only for schema validation; validation
does not connect to a database. Never use it to run migrations.

## Coverage and remaining verification

The domain tests cover ISBN checksums, UTC due-date calculation, integer
minor-unit overdue quotes, renewal rules, damaged-copy status, strict
membership/idempotency validation, reservation query/cancellation schemas,
and barcode return validation. The notifications package tests cover
privacy-minimized reservation-ready notice content and deduplication.
Database-backed transaction, branch-isolation, concurrent issue, reservation
lifecycle, and HTTP integration tests are still required.

The current Vitest run is blocked before test execution by a missing workspace
`zod` link. A separate Node TypeScript-stripping smoke check passed for pure
catalog and circulation rules. The web type-check reports 439 diagnostics,
including unresolved `@arclivo/library` workspace imports and unrelated
existing project errors. The targeted ESLint run failed while loading the
repository configuration with a circular-structure exception; no lint result
was produced. Prettier checks pass.

No database migration has been applied. PostgreSQL RLS and restricted runtime
role behavior, Prisma Client integration, API/UI behavior, and production
build integration remain unverified until run in a configured
workspace/database environment.
