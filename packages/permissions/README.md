# Authorization package

`@arclivo/permissions` is the shared source for permission metadata, the 25
versioned role templates, permission-aware navigation, policy evaluation, and
school-role management. Client-safe types and registry metadata are exported
from the package root. Database-backed services are server-only and exported
from `@arclivo/permissions/server`.

## Current implementation boundary

- Authorization defaults to deny. School authorization revalidates the signed
  session's account, membership, school, and branch against PostgreSQL inside
  `withTenantTransaction`.
- School and branch scopes are supported. A branch decision requires an active
  branch and active branch memberships. Class, subject, assigned, own, and
  linked scopes fail closed until relationship models and resource policies
  exist.
- Critical role-management permissions require a second-factor verification
  from the previous 15 minutes. Reauthenticate with TOTP before changing roles.
- The permission catalog includes future business modules, but only
  `users.view`, `permissions.view`, and the `roles.*` operations currently
  wired to server-side management services are marked implemented. Planned
  permissions are not effective, selectable in custom roles, or represented as
  working business functions.
- Custom school roles, tenant-scoped assignment, revocation, archiving,
  delegation checks, append-only assignment history, audit events, and
  authorization-version invalidation are implemented in source.
- Platform-role assignment/evaluation, support access workflows, permission
  override workflows, access reviews, and class/subject/guardian policies are
  not implemented. Permission override rows are intentionally ignored by the
  resolver until an approved workflow exists.
- Redis snapshots are partitioned by environment, school, membership, and
  authorization version, have a short TTL, and honor assignment start/expiry
  boundaries. Redis failure falls back to the current tenant transaction.

## Catalog seeding

The versioned templates and permission metadata are in `src/registry`. Seed
them after applying migrations with the migration credential:

```powershell
pnpm --filter @arclivo/permissions seed
```

The script reads `DATABASE_MIGRATION_URL` and verifies that the connected
database role is a member of `arclivo_migrator`. It is repeatable: permissions
are upserted, while existing system roles and their role grants are not
expanded on reruns. Changes to existing default grants require an explicit,
reviewed data migration; do not silently expand school privileges during
deployment. Do not seed production user accounts.

## Verification requirements

Run the focused package tests and type-check after dependencies are installed.
Prisma validation/generation, PostgreSQL migration execution, and RLS tests
with the actual non-owner runtime login are still required before describing
the system as production-verified.
