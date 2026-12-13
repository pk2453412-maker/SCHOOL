# School management and onboarding foundation

## Current implementation boundary

The current source implements a read-only platform school detail report and a
limited internal database-provisioning service. It does not implement the
Phase 7 onboarding wizard or school lifecycle management.

### Read-only platform school details

The platform detail page and API use the verified platform actor and require
`platform.schools.view` in the server service. Cross-school data is returned by
the fixed `platform_school_detail(UUID)` SQL function through
`withPlatformTransaction`; the web request does not use a platform-admin
database credential or arbitrary SQL. The function only reports stored profile,
branch, current academic session, website, domain, and feature state. Stored
certificate/domain states do not establish live DNS, TLS, or routing.

### Internal provisioning service

The existing `provisionSchool` service still accepts a dedicated
`platformAdminPrisma` client. It is an internal service, not an authorized web
API. It validates the input, uses an idempotency key and a database transaction,
reserves school identity through the existing numbering engine, and currently
creates:

- A pending school, school profile, and primary active branch.
- A validated current academic session with date-only start/end values.
- School settings and a website/theme/settings configuration.
- Twenty validated website page definitions, all in `DRAFT`, and initial
  navigation entries.
- A globally registered primary platform subdomain in pending verification
  state.
- Disabled overrides for every registered feature.
- A provisioning record and audit event.

Website page definitions are scaffolding and are not rendered or published.
Storage remains pending. No owner identity, membership, protected role
assignment, invitation, or invitation delivery is created.

The provisioning integration test now asserts the academic session and draft
page records, but it only runs when a dedicated `PLATFORM_TEST_DATABASE_URL` is
configured. A live test using the restricted runtime login is also required
for any future web-facing school operations.

## Security constraints for future work

- Do not call `provisionSchool` from a web route with a privileged database
  client. Do not grant the ordinary runtime login broad school-table writes or
  weaken tenant RLS.
- Any future provisioning request needs an explicit platform permission,
  verified server-side actor, idempotency protection, and an isolated
  privileged execution boundary. A reliable outbox/worker must be designed
  before introducing post-commit side effects.
- Invitation tokens must never be returned from an API or placed in logs or
  onboarding drafts. Owner invitations require a real delivery integration,
  expiry/single-use enforcement, verified email, and controlled role assignment.
- File metadata and files require tenant-scoped authorization. Implement
  streaming, content/signature validation, resource limits, image processing,
  private retrieval, replacement compensation, and safe cleanup before
  presenting upload actions as functional.
- Keep school operational status separate from onboarding and subscription
  state. Lifecycle changes must have explicit transitions, prerequisites,
  server-side authorization, audit records, and cache/session consequences.
- Do not call website definitions active webpages. Publishing, public routing,
  custom-domain proof, and certificate issuance remain separate future
  workflows.
