# Multi-tenancy

Arclivo uses one PostgreSQL database and one shared ERP codebase. Each school
has a UUID primary key, globally unique school code and slug, and a tenant
status. Branches, academic sessions, settings, website content, domains,
features, files, audit events, and number series are scoped to that school.

## Tenant context

The server-side tenant context contains a school UUID and optional branch,
academic-session, request, and actor identifiers. `resolveTenantContext`
validates shape only; it does not authenticate a user or authorize a school.
Until authentication and authorization exist, callers must not use a
browser-provided school ID as authority and no tenant API is exposed.

`withTenantTransaction(prisma, context, callback)` validates the context,
starts a Prisma transaction, calls parameterized `set_config(..., true)` for
the context values, verifies the school and optional branch/session, then
passes the same transaction client to the callback. Transaction-local values
are discarded on commit and rollback, preventing pooled-connection context
from being reused across requests.

## Relational isolation

Tenant tables have `school_id` indexes and RLS policies. Composite foreign keys
include school ID when records may reference a branch, academic session,
website, page, or file. PostgreSQL therefore rejects a record from one school
that points to another school's branch or file even if application validation
is accidentally omitted.

Domain hostnames are canonicalized to lowercase ASCII/IDNA form before
registration. The database enforces global hostname uniqueness and normalized
hostname syntax. Reserved names and platform-domain rules are validated by the
domain service. DNS ownership checks and certificate issuance are not
implemented; only active, verified domains may eventually serve public
websites, and pending domains must not serve them.

## Cache and background work

`@arclivo/cache` uses environment-qualified tenant keys, validates cached
values, supports explicit database fallback, and scopes invalidation to a
school. PostgreSQL remains the source of truth. Future workers and scheduled
tasks must use the same tenant context, authorization rules, and idempotency
requirements as web requests.

Feature entitlements are not authorization. They never replace future
permission checks.
