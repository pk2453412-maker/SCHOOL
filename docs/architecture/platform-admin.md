# Platform administration and reporting

## Platform boundary

The platform route group is protected by `apps/web/src/app/(platform)/layout.tsx`.
It resolves a verified platform actor from the server session, loads effective
platform permissions, and filters the shared AppShell navigation. This filtering
is presentation only: every report service and system-health service repeats
server-side platform permission checks. School memberships and school role
assignments do not grant platform access.

Platform report queries use the ordinary runtime database client and
`withPlatformTransaction`. They do not use the platform-admin, migration, or
backup database credentials. Tenant-scoped work continues to use
`withTenantTransaction`.

## Cross-school reporting

The additive migration
`20261209000600_platform_dashboard_read_reporting` defines fixed read-only
reporting functions for school and branch totals, registration growth,
website/domain summaries, active FileAsset aggregates, and paginated
directories. The functions have a fixed `search_path`, are owned by
`arclivo_migrator`, revoke execution from `PUBLIC`, and grant execution to
`arclivo_app`. Their SQL selects only defined administrative columns and
aggregate values; it does not return file paths, website JSON content, or
student/staff records.

The server service validates filters, verifies platform permissions inside the
platform transaction, calls only these fixed functions, and converts numeric
counts with safe-range checks. The database context check is defense in depth,
not independent proof of authentication: request authorization must remain in
the server service. Do not expose direct function invocation to clients.

The dashboard distinguishes:

- Current school and branch status totals from registration counts in the
  selected time window.
- Monthly registrations and cumulative registered school records from
  historical status transitions, which are not available.
- Website page records and stored domain/certificate metadata from live
  publication, routing, DNS, or TLS checks.
- Active `FileAsset` logical byte totals from physical disk capacity.
- Unconfigured host, worker, backup, and physical storage providers as
  `UNKNOWN`, not healthy or zero.

## Routes

- `/admin`: authorized school network metrics and growth chart.
- `/admin/schools`: read-only, server-paginated school directory.
- `/admin/branches`: read-only, server-paginated branch directory.
- `/admin/websites`: read-only website configuration and page-record overview.
- `/admin/domains`: read-only domain registry and stored certificate state.
- `/admin/system`: bounded PostgreSQL connection and Redis `PING` checks.
- `/platform/roles` and `/platform/support-access`: existing Phase 5 workflows
  displayed inside the shared platform shell.

System-health access requires `platform.system.health`. The PostgreSQL probe
uses the application runtime pool with transaction-local `statement_timeout`;
the Redis probe uses bounded connection and command timeouts. Redis key
inspection, database internals, queue actions, and host-level metrics are not
exposed.

## Migration and validation

Apply the reporting migration only through the established migration workflow
against a dedicated development/test PostgreSQL database. Then seed/update the
authorization catalog as documented in the Phase 5 progress notes. Validate
the migration and every report using the configured non-owner `arclivo_app`
runtime role and a verified platform transaction. Confirm unauthorized actors
and requests without platform context are denied. Never use a production
database for this validation.

In the current workspace, migration application, live RLS checks, Prisma
validation, type-checking, lint, production build, API integration tests, and
browser checks remain pending. The workspace dependencies are incomplete.
These source changes are not evidence of production database isolation or
operational health.

## Not implemented in this phase

School detail pages, platform user administration, platform activity/audit and
security event feeds, global resource search, notifications, general settings,
billing/revenue analytics, website publishing, DNS/TLS automation, CPU/RAM
telemetry, queue metrics, backup verification, storage capacity collection,
and operational alert workflows remain unimplemented. Do not add navigation
links or success-shaped placeholder behavior for these modules.
