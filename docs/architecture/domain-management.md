# Domain management architecture

Phase 9 source adds a centralized domain registry around the existing
`Domain` model. The primary persisted states are:

- lifecycle: `PENDING`, `ACTIVE`, `DISABLED`, `ARCHIVED`;
- ownership: `PENDING`, `VERIFIED`, `EXPIRED`, `REVOKED`, `FAILED`;
- DNS: `UNKNOWN`, `PENDING`, `CONFIGURED`, `MISCONFIGURED`, `UNAVAILABLE`;
- certificate: `NOT_REQUESTED`, `PENDING`, `ISSUING`, `ACTIVE`, `RENEWING`,
  `EXPIRING`, `EXPIRED`, `FAILED`;
- routing: `DISABLED`, `PENDING`, `ACTIVE`, `ERROR`.

Supporting models retain TXT ownership challenges, DNS observations,
certificate metadata, lifecycle events, provisioning jobs, and health
snapshots. Private keys are never stored in PostgreSQL.

The school API creates pending custom domains, generates a random tenant-bound
TXT challenge, and enforces custom-domain capacity from the active plan
snapshot. Default subdomains are created during provisioning but remain
separate from custom-domain capacity. Platform operations activate, disable,
or disconnect mappings only through explicit, audited actions.
