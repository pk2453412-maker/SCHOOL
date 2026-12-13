# Database migrations

The migration history begins with
`packages/database/prisma/migrations/20260602000100_enterprise_tenant_foundation`.
It creates the foundation tables, constraints, custom partial indexes, RLS
policies, role grants, and append-only audit trigger. It does not drop existing
objects or seed production data.

The identity and authorization migrations follow the foundation migration.
Phase 5 RBAC is added by
`packages/database/prisma/migrations/20261209000100_enterprise_rbac`.
After deploying migrations, seed its permission catalog and protected role
templates with `pnpm --filter @arclivo/permissions seed`; the seed command
requires `DATABASE_MIGRATION_URL` to connect as a role that is a member of
`arclivo_migrator`. It does not seed user accounts or expand existing default
role grants.

## Role bootstrap

1. Connect to the dedicated application database with a DBA account.
2. Run `infrastructure/database/bootstrap-roles.sql` once.
3. Create separate login users for migration, application runtime, and
   platform-admin runtime. Grant respectively `arclivo_migrator`,
   `arclivo_app`, `arclivo_platform_admin`, or `arclivo_backup`. Use `\password role_name` in
   `psql` to set credentials interactively; do not place passwords in SQL files.
4. Ensure the application login is not a table owner, superuser, or member of
   the platform-admin role.
5. Configure `DATABASE_URL`, `DATABASE_MIGRATION_URL`,
   `PLATFORM_ADMIN_DATABASE_URL`, and `BACKUP_DATABASE_URL` with distinct credentials. Configure
   `DATABASE_SHADOW_URL` only to a disposable development shadow database.

The migration checks that the four group roles exist and that the connection
is a non-superuser, non-`BYPASSRLS` login granted `arclivo_migrator`. It grants
the migration role cross-tenant access for schema/data migrations but does not
create login users or passwords. Keep that credential unavailable to
application processes. Backup read grants are configured for existing and
future migration-owned tables and sequences.

## Workflow

```powershell
pnpm db:validate
pnpm db:generate
pnpm db:migrate
pnpm db:status
```

`db:migrate` uses Prisma `migrate dev`, which is for development only and
requires an isolated shadow database. Production deployment uses:

```powershell
pnpm db:migrate:deploy
```

Never use `migrate dev`, `db push`, or a reset command against production.
Inspect migration SQL and data impact before deployment. If a database already
has untracked/manual tables, stop and baseline it deliberately rather than
trying to force the initial migration over existing objects.

The database URLs and Prisma 7 configuration are described in `.env.example`
and `packages/database/prisma.config.ts`.
