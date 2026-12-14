# Disaster Recovery

**Operational state: not exercised.** No production backup destination, independent restore host, recovery time objective (RTO), recovery point objective (RPO), or data-owner approval was available at Phase 30.

## Required before launch

- Set organization-approved RTO/RPO targets for PostgreSQL and persistent public/private VPS storage.
- Keep encrypted backups separate from the application host and test access to the recovery key under dual-control policy.
- Provision an isolated recovery host with compatible PostgreSQL, Docker Compose, storage capacity, DNS/TLS, and versioned deployment artifacts.
- Run the documented checksum, isolated database restore, storage archive verification, application smoke tests, and tenant boundary tests.
- Record restore duration, data loss window, operator, release, and manifest verification result.
- Rehearse DNS cutover and application rollback without destructive production changes.

The repository's restore helper defaults to a separate `arclivo_restore_check` database, but it still contacts the Compose PostgreSQL service. Confirm the service is a disposable recovery target before running it. No RTO/RPO or recoverability claim is made.
