# Release readiness

**Decision: NOT_READY**

This is a source and local-verification checkpoint, not production approval.
No authorized VPS, production credentials, custom-domain ownership proof,
restricted PostgreSQL runtime, or isolated staging environment was available.
Source presence, mocked tests, and an Android JavaScript export do not satisfy
the release gates.

## Phase inventory

Statuses are conservative and based on the phase evidence in
[`DEVELOPMENT_PROGRESS.md`](./DEVELOPMENT_PROGRESS.md) plus targeted source
inspection. `IMPLEMENTED_BUT_UNTESTED` does not mean a production workflow
passed. The repository has no Phase 27 entry in its progress log; analytics
code exists, but phase completeness is therefore classified as partial.

| Phase | Module                           | Status                          |
| ----- | -------------------------------- | ------------------------------- |
| 01    | Enterprise monorepo architecture | IMPLEMENTED_BUT_UNTESTED        |
| 02    | Premium UI design system         | IMPLEMENTED_BUT_UNTESTED        |
| 03    | PostgreSQL and multi-tenancy     | IMPLEMENTED_BUT_UNTESTED        |
| 04    | Authentication and sessions      | PARTIALLY_IMPLEMENTED           |
| 05    | Roles and permission engine      | PARTIALLY_IMPLEMENTED           |
| 06    | Super Admin dashboard            | IMPLEMENTED_BUT_UNTESTED        |
| 07    | School and branch management     | PARTIALLY_IMPLEMENTED           |
| 08    | Subscription and billing         | PARTIALLY_IMPLEMENTED           |
| 09    | Custom domains and SSL           | EXTERNAL_CONFIGURATION_REQUIRED |
| 10    | Support and platform monitoring  | PARTIALLY_IMPLEMENTED           |
| 11    | Dynamic website rendering        | IMPLEMENTED_BUT_UNTESTED        |
| 12    | Visual website builder           | IMPLEMENTED_BUT_UNTESTED        |
| 13    | Website components and templates | IMPLEMENTED_BUT_UNTESTED        |
| 14    | Public pages and CMS             | IMPLEMENTED_BUT_UNTESTED        |
| 15    | SEO, publishing and versioning   | IMPLEMENTED_BUT_UNTESTED        |
| 16    | School ERP dashboard             | PARTIALLY_IMPLEMENTED           |
| 17    | Students and admissions          | IMPLEMENTED_BUT_UNTESTED        |
| 18    | Employees, teachers and HR       | IMPLEMENTED_BUT_UNTESTED        |
| 19    | Classes, subjects and timetables | IMPLEMENTED_BUT_UNTESTED        |
| 20    | Attendance and leave             | IMPLEMENTED_BUT_UNTESTED        |
| 21    | Fees, accounting and payroll     | IMPLEMENTED_BUT_UNTESTED        |
| 22    | Examinations and results         | IMPLEMENTED_BUT_UNTESTED        |
| 23    | Homework and LMS                 | IMPLEMENTED_BUT_UNTESTED        |
| 24    | School operations                | PARTIALLY_IMPLEMENTED           |
| 25    | Communication and notifications  | EXTERNAL_CONFIGURATION_REQUIRED |
| 26    | Workflow automation              | IMPLEMENTED_BUT_UNTESTED        |
| 27    | Analytics and reporting          | PARTIALLY_IMPLEMENTED           |
| 28    | User portals                     | PARTIALLY_IMPLEMENTED           |
| 29    | Android and iOS application      | IMPLEMENTED_BUT_UNTESTED        |

`NOT_IMPLEMENTED` and `BLOCKED` are not used to imply that absent functionality
was exhaustively proven absent. Unavailable tests and infrastructure are
recorded as release blockers below rather than treated as successful checks.

## Blocking release gates

1. Complete dependency installation and pass root lint, typecheck, unit tests,
   security tests, and production build. Resolve all failures, including the
   previously recorded web build, lint configuration, and permission baseline
   failures.
2. Apply all migrations to an isolated PostgreSQL instance; pass tenant-isolation
   and RLS tests using the actual non-owner, non-superuser runtime credentials.
3. Pass authenticated end-to-end tests for the critical school, guardian,
   teacher, employee, administrator, and private-file workflows.
4. Reconcile fee ledgers and posted balanced journals under duplicate and
   concurrent payment events using a sandbox provider and an isolated database.
5. Validate Docker Compose and production images on Linux; complete a staging
   deployment and health checks.
6. Produce encrypted database and file backups, restore them to an isolated
   recovery environment, and verify references and critical workflows.
7. Run controlled load, performance, accessibility, and browser viewport
   suites against staging; record actual resource measurements and results.
8. Configure monitoring, operator alerts, verified domains/TLS, provider
   credentials, privacy review, and commercial terms before launch.
9. Evaluate Android and iOS independently. Native builds, signing, devices, and
   marketplace review are not verified; no store publication is authorized.

## Deployment preparation changes

- Production and staging Compose now use separate web/worker environment files.
  Keep migration, platform-admin, test-database, and backup credentials in the
  operator environment only.
- Production migrations now run in a dedicated `migrator` build target rather
  than attempting to invoke pnpm from the web runtime image.
- The worker container now has a start script and retains the pinned pnpm
  runtime needed by its Compose command.
- Backup preflight now requires a recent, complete, checksummed database and
  storage backup (except for an explicitly authorized empty-instance bootstrap).
- Legacy restore verification now uses a separate isolated Compose project and
  temporary storage tree rather than the production PostgreSQL service.
- Local PostgreSQL initialization now provisions distinct non-superuser
  application logins and the isolated Prisma shadow database.

These configuration changes have not been built or executed in Docker here.
See [`security/final-security-audit.md`](./security/final-security-audit.md)
and [`deployment/docker-production.md`](./deployment/docker-production.md).
