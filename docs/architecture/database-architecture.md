# Database architecture

PostgreSQL is the shared source of truth for all schools. All tenant records
live in the same database and schema; school-specific databases, schemas, and
application deployments are not part of this design. Prisma models are in
`packages/database/prisma/schema.prisma`. The initial non-destructive schema
and custom PostgreSQL security objects are in the versioned migration directory.

## Foundation models

The schema defines School, SchoolProfile, Branch, AcademicSession, Domain,
SchoolSettings, Website, WebsiteSettings, WebsiteTheme, WebsitePage,
WebsiteRevision, WebsiteNavigation, FeatureDefinition, SchoolFeatureOverride,
FileAsset, AuditLog, NumberSeries, and ProvisioningRequest. It intentionally
does not add student, staff, billing, or other future ERP module tables.

Primary keys are UUIDs. Tenant-specific unique constraints include school
scope where appropriate. PostgreSQL custom indexes enforce one active primary
branch, one current academic session, one primary domain, one home page, and
unique number-series scopes. Those partial indexes and the RLS policies are
hand-authored in migration SQL because Prisma schema declarations do not
represent every PostgreSQL policy and partial-index predicate.

Flexible JSONB is limited to settings, website layout/configuration,
revision snapshots, audit metadata, and the validated provisioning input.
Writers must validate JSON with the schemas in the database and
`@arclivo/website-builder` packages. JSON is not executable code or HTML.

## Roles and request flow

Database roles are provisioned separately using
`infrastructure/database/bootstrap-roles.sql`; login credentials are managed
outside source control. Runtime web requests use the non-owner app role. A
single tenant operation runs in `withTenantTransaction`, which installs
transaction-local school/branch/session/request/actor context with parameterized
`set_config` calls, verifies that the tenant resources belong together, and
passes one transaction client to all work.

Internal provisioning and development seeding require the restricted platform
admin role. They are not exposed through an unauthenticated route. Migration
operations use a separate migration login with an explicit cross-tenant
migration policy, but without superuser or `BYPASSRLS`. The app and
platform-admin group roles also lack `BYPASSRLS`; only the read-only backup
group has it. Provisioning creates per-school entitlement overrides initialized
from the feature catalog defaults.

## Migration and runtime state

The migration has been authored but could not be applied or validated against a
live PostgreSQL service in this environment. It creates objects without
dropping existing data. The workspace previously had no versioned migration;
if a database already contains manually-created tables, do not apply this
initial migration until its state is inspected and an explicit baseline plan
is approved.

Use `pnpm db:validate`, `pnpm db:generate`, and `pnpm db:migrate` during local
development. Production uses `pnpm db:migrate:deploy` with migration-only
credentials. Never run `migrate dev` against production; its shadow database
must be disposable.

See [database models](./database-models.md),
[multi-tenancy](./multi-tenancy.md), and
[tenant security](./tenant-security.md) for enforcement details.
