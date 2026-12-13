# Tenant and data safety requirements

Tenant RLS, composite tenant foreign keys, transaction-local context helpers,
and restricted PostgreSQL group roles are now defined in the database
foundation. See [multi-tenancy](./multi-tenancy.md) and
[tenant security](./tenant-security.md) for actual coverage and current
limitations. Authentication, authorization, and school membership remain
future work; tenant context shape validation alone is not authorization.

For tenant-owned records:

- Require a validated, authorized school membership for every operation.
- Derive the active school from authenticated membership and verified domain
  resolution; never accept an untrusted client `schoolId` as authority.
- Add `schoolId` to tenant-owned tables and include it in tenant-scoped indexes
  and composite unique constraints (for example `(schoolId, externalId)`).
- Use tenant-safe composite foreign keys where related records must belong to
  the same school; enforce branch and academic-session scope consistently.
- Scope every read, update, delete, background job, search, and cache key.
  Include tenant and branch/session context in cache keys.
- Prevent IDOR by authorizing the requested resource under the caller's
  authorized tenant before returning or mutating it.
- Restrict administrative access using explicit server-side platform
  permissions and audited break-glass access.
- Enforce private file authorization before opening a file; never serve private
  storage from a static/public directory.
- Set tenant context transaction-locally, use the restricted runtime role, and
  run RLS integration tests using its actual database credentials. Do not rely
  only on application-level `schoolId` filters.
- Add audit events for sensitive operations and define soft deletion/retention
  per data category.
- Use transaction-safe workflows and idempotency controls for future financial
  operations. Isolate records by academic session where the business rules
  require it.
- Use bounded connection pools; production pooling and migration/backup
  procedures require operational validation.

Do not expose tenant-specific endpoints until authentication, authorization,
server-derived tenant context, database role setup, and cross-tenant
integration tests are in place. RLS and tests have not yet been executed against
a live database in this environment.
