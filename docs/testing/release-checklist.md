# Release Checklist

Status at Phase 30: **NOT_READY**.

- [x] Frozen dependency install passed before final lockfile security overrides.
- [x] Root offline unit suite passed (329 tests); mobile suite passed (17 tests).
- [x] Security unit suite passed (28 tests).
- [x] Prisma schema validation passed; client generation passed.
- [x] Production dependency audit reports no known vulnerabilities after lockfile overrides.
- [ ] Rerun `pnpm install --frozen-lockfile` against the final lockfile.
- [ ] Resolve all full-lint errors and warnings accepted for release.
- [x] Run root production web build (`pnpm build`).
- [ ] Build and validate production Docker images and Compose config on Linux.
- [ ] Apply migrations only to isolated staging and verify rollback compatibility.
- [ ] Run tenant isolation with the restricted app runtime role and actual PostgreSQL RLS.
- [ ] Run finance reconciliation and provider sandbox/idempotency suites.
- [ ] Verify private file authorization and tenant-safe cache/job/report behavior in staging.
- [ ] Validate Compose and Nginx on Linux; complete staging smoke and user journeys.
- [ ] Restore backups into an isolated target and record RTO/RPO results.
- [ ] Configure monitoring/alerts and rehearse incident response and rollback.
- [ ] Complete measured load and accessibility/browser reviews.
- [ ] Complete signed Android and iOS builds, device tests, and marketplace privacy reviews.
- [ ] Complete privacy, safeguarding, legal, and commercial approvals.
- [ ] Obtain explicit deployment authorization for an identified VPS/domain/release.
