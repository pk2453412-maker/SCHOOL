# PostgreSQL and Prisma foundation

PostgreSQL is the shared source of truth. This package contains the school,
branch, academic-session, domain, settings, website, feature, file, audit,
number-series, and provisioning-request models; the first migration also
defines custom constraints, RLS policies, roles/grants, and an append-only
audit trigger. Tenant-aware operations use the helpers exported from
`@arclivo/database/tenant`.

The Prisma client uses the PostgreSQL driver adapter and reads the restricted
runtime `DATABASE_URL`. Prisma CLI operations read the separate
`DATABASE_MIGRATION_URL`. Internal provisioning and development seeding use a
separate `PLATFORM_ADMIN_DATABASE_URL`; they are not exposed through web API
routes.

Run `pnpm db:validate`, `pnpm db:generate`, `pnpm db:migrate`,
`pnpm db:status`, and `pnpm db:seed` only after configuring the database roles
and environment described in
[`../../docs/development/database-migrations.md`](../../docs/development/database-migrations.md).
The development seed refuses to run unless `NODE_ENV=development` and
`ALLOW_DEVELOPMENT_SEED=true`. It uses fictional schools and reserved example
domains.

See the
[`../../docs/architecture/database-architecture.md`](../../docs/architecture/database-architecture.md),
[`../../docs/architecture/multi-tenancy.md`](../../docs/architecture/multi-tenancy.md),
and
[`../../docs/architecture/tenant-security.md`](../../docs/architecture/tenant-security.md)
documents for system boundaries and security limitations.
