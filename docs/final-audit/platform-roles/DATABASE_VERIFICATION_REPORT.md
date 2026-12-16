# Database verification report

## Local database

- PostgreSQL database name observed as arclivo_school on localhost.
- Prisma reported 51 migrations found and the schema up to date.
- Local migrations in this audit repaired platform directory function return types and granted the application runtime role narrow sales CRM table access.
- No schema reset or destructive migration was run.
- Local seed and demo data are fictional.

## Runtime role and sales access

The application runtime connection reported current role arclivo_app_runtime, superuser false, and BYPASSRLS false. Sales lead and pipeline read services completed successfully with zero demo rows after the grant migration. Existing RLS remains responsible for row scope.

## Tests

The database test command passed 34 tests across 7 files and skipped 30 tests across 19 files. The skipped cases require a separate PLATFORM_TEST_DATABASE_URL or TENANT_TEST_DATABASE_URL. The local seeded application database was not substituted for those destructive or fixture-heavy integration tests.

Database verdict PARTIAL. Production database, recovery, migration upgrade history, backup restoration, and exhaustive tenant isolation remain unverified.
