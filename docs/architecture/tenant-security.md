# Tenant security

## PostgreSQL roles

`infrastructure/database/bootstrap-roles.sql` creates four non-login group
roles:

- `arclivo_migrator`: schema creation and migration ownership, used only by
  migration credentials. A dedicated RLS policy allows cross-tenant access
  for migrations; protect this credential as a privileged secret.
- `arclivo_app`: runtime CRUD privileges on tenant data, read-only access to
  global feature definitions, and append-only audit insertion.
- `arclivo_platform_admin`: explicit administrative table privileges and
  platform-scoped provisioning/audit access.
- `arclivo_backup`: read-only table access for encrypted backups; this
  dedicated role alone has `BYPASSRLS` so backups include every tenant.

Except for the explicitly read-only backup role, group roles are created
without superuser, database/role creation, replication, or `BYPASSRLS`
privileges. Create separate login accounts and grant only the matching group
role. The app login must not own tables or inherit the migration,
platform-admin, or backup role. Credentials belong in protected runtime
configuration, never in source files or client bundles.

The platform-admin RLS policies intentionally allow cross-tenant database
access for internal operations. Treat that credential as highly sensitive;
keep its client inside server-only code and never expose it to browser requests.

## Row-level security

RLS is enabled and forced for schools, profiles, branches, sessions, domains,
school settings, websites and website content, feature overrides, file assets,
number series, audit logs, and provisioning requests. Tenant policies compare
the row's school ID (or the school primary key for `schools`) with
`NULLIF(current_setting('app.current_school_id', true), '')::uuid`.

Missing context returns no tenant rows and rejects writes. The app role cannot
read audit logs, mutate/delete audit rows, or read provisioning requests.
Feature definitions are global catalog data and are readable by the app role.
Audit rows are protected by both restricted grants and an append-only trigger.

## Limits and required controls

RLS provides database defense in depth; it is not a substitute for
authentication, authorization, membership checks, or request validation. A
compromised server process with the app database credential can issue SQL that
sets a custom GUC, so parameterized context setup must only receive
server-verified values and database credentials must remain server-only.
`resolveTenantContext` currently validates structure only. Authentication,
school membership, platform permission checks, domain ownership verification,
and public route integration remain deferred to later phases.

Tenant RLS and cross-tenant foreign-key tests are written to use
`TENANT_TEST_DATABASE_URL`, which must connect as the actual restricted app
login. They have not been executed because PostgreSQL is unavailable in this
environment. Do not treat source-only tests as proof that the deployed roles
and policies are configured correctly.
