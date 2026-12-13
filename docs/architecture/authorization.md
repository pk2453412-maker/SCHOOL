# Authorization and role management

## Architecture

`@arclivo/permissions` owns the permission registry, role templates, scope
types, default-deny evaluator, and navigation filtering. Browser-side
permission-aware UI is for presentation only. Every protected operation must
authorize again on the server.

School actors are derived from the verified HttpOnly session. Authorization
revalidates account, active school membership, school status, and active
branch membership in a `withTenantTransaction`; browser-provided school,
membership, branch, role, and permission values are never authority. School
role mutation and assignment services use that transaction client, lock the
school row, check delegation authority, bump the school authorization version,
write assignment history, and append an audit event.

Platform actors are also derived from the verified HttpOnly session. Platform
login pins the selected active `PlatformMembership` through the MFA challenge,
session rotation, and request resolver. Platform authorization uses a separate
`withPlatformTransaction`, independent of school membership context, and
versioned platform role assignments. The legacy platform membership type is
not used as an authorization grant. Platform role changes require recent
two-factor verification and append assignment history. The platform role
administration page is at `/platform/roles`.

Permission grants remain paired with their own role assignment, tenant, branch
restriction, and scopes. They are not flattened across unrelated role grants.
Explicit denial is supported by the policy evaluator but no grant/override API
currently creates database denials. Missing context and unsupported resource
relationships deny access.

## Current boundary

- The registry contains all 25 role templates and permission metadata for the
  platform and school modules.
- Effective school permissions remain limited to `users.view`,
  `permissions.view`, and the implemented `roles.*` operations.
- Effective platform permissions are limited to `platform.roles.view`,
  `platform.roles.manage`, `platform.roles.assign`, and the separately
  constrained `platform.support.grant_access`,
  `platform.support.approve_access`, and
  `platform.support.revoke_access` workflows. Other platform and school module
  permissions remain planned and cannot authorize business operations until
  the corresponding services exist.
- School-wide and branch scopes are evaluated. Branch access additionally
  requires the active school membership to be a member of the verified branch.
- `CLASS`, `SUBJECT`, `ASSIGNED`, `OWN`, and `LINKED` are not backed by resource
  policies yet and fail closed.
- School custom-role creation, editing, assignment, revocation, and archiving
  are permission- and delegation-checked. School-wide role-management methods
  require school-wide authority; branch-only managers cannot inspect or mutate
  school-wide membership/role administration.
- Critical role-management permissions require TOTP verification within the
  previous 15 minutes. Reauthenticate before sensitive role changes.
- Platform role template viewing and role assignment/revocation are
  permission-checked, protect the final active owner, require fresh 2FA, and
  invalidate the platform authorization version. Platform Super Admin
  bootstrapping is a separate operator action, not an automatically seeded
  account; it requires the migration credential, distinct active operator and
  target memberships, an approval reference, and target MFA.
- School permission overrides use separate request/approval, expiration,
  scope, delegation, audit, and authorization-version checks. Explicit denies
  take precedence; allows remain subject to feature entitlements. The
  management interface is available at `/settings/access/overrides`.
- Platform support grants require independent approval, recent 2FA, an active
  school, implemented low-risk read permissions, and a maximum two-hour
  duration. They are effective only through `withSupportAccessTransaction`;
  no student/staff business service currently invokes that wrapper.
- School access reviews snapshot active assignments, grant keys, and scopes,
  then record one-way retain or revoke decisions, with revocation subject to
  the normal delegation and owner-protection guards. Platform-role access
  reviews are not implemented.
- Feature entitlements are checked for permissions that declare a feature.
  No planned permission becomes usable solely because an entitlement exists.

## Database and seeding

The authorization migrations are
`20261209000100_enterprise_rbac`,
`20261209000200_platform_session_context`, and
`20261209000300_platform_role_permissions`,
`20261209000400_permission_override_workflow`, and
`20261209000500_school_access_reviews` under
`packages/database/prisma/migrations`. They add RLS-protected authorization
records, tenant-safe composite references, a platform-bound session identity,
assignment history, system-template protections, and owner/MFA constraints.
Legacy override rows have no requester and remain pending, so they cannot be
approved by the new workflow. Existing support grants receive workflow version
1 and cannot authorize access through the new wrapper; they remain stored and
can be explicitly revoked by an authorized platform operator.
The migrations have not been applied or validated against a live PostgreSQL
instance; do not claim RLS isolation until tests run using the actual
non-owner `arclivo_app` login.

After applying migrations, seed catalog data using
`pnpm --filter @arclivo/permissions seed`. The script requires
`DATABASE_MIGRATION_URL` to connect as a role that is a member of
`arclivo_migrator`. Role templates are versioned in source. Seeding does not
expand existing system-role grants; grant changes need an explicit data
migration and review. For the first platform owner only, use
`pnpm --filter @arclivo/permissions bootstrap:platform-owner` after recording
an independent approval reference and provisioning the target and operator
memberships. No account or password is seeded by this operation.

## Required verification

Run focused permission tests, package/web type-check and lint, Prisma
validation and generation, and the complete migration/RLS test suite against
disposable PostgreSQL databases. Confirm tenant isolation with the actual
runtime login. Those checks remain pending until dependencies and database
services are available.
