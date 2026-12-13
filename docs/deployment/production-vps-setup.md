# Production VPS Setup Runbook

## Target Host Baseline

- OS: Hardened Ubuntu LTS 24.04 on Linux VPS.
- Runtime prerequisites: Docker Engine + Docker Compose v2, UFW/nftables firewall, OpenSSH (key-based auth), Chrony/NTP time sync, logrotate, Let's Encrypt ACME challenge directory (`/srv/arclivo/acme`), persistent data root (`/srv/arclivo-school`).

## Directory Structure on VPS

```text
/srv/arclivo-school/
├── storage/
│   ├── public/
│   ├── private/
│   ├── temp/
│   └── quarantine/
└── backups/
    ├── daily/
    └── deployment-history.log
```

## Hardening Baseline

1. Create a dedicated non-root deployment user (`arclivo`) in the `docker` group.
2. Verify SSH key login works before disabling password authentication or direct root SSH login (`PasswordAuthentication no`, `PermitRootLogin no`).
3. Allow only SSH (restricted if bastion/VPN available), TCP 80 (ACME + HTTPS redirect), and TCP 443 (HTTPS) in host firewall; **never publish PostgreSQL (5432) or Redis (6379) externally**.
4. Install unattended security updates (`unattended-upgrades`), verify `chronyc tracking`, and install systemd units from `infrastructure/systemd/`.
5. Provision database runtime roles via `infrastructure/database/bootstrap-roles.sql` so application runtime `DATABASE_URL` does not use `postgres` or `BYPASSRLS`.
6. Create `.env.production` for operator-only Compose interpolation and protected deployment/backup use. Copy the production web and worker examples into `.env.production.web` and `.env.production.worker`; provide each service only its restricted credentials. Never inject `DATABASE_MIGRATION_URL`, platform-admin credentials, or backup encryption material into web or worker containers.
7. Before a normal deployment, retain a recent checksummed database-and-storage backup. For an approved first deployment only, use `ALLOW_BOOTSTRAP_DEPLOY=true` with the deploy command. `preflight.sh` rejects a missing, incomplete, checksum-invalid, or stale backup by default.

## White-label distribution

Share a persistent private APK directory between the release web service and the dedicated Android builder. Keep signing material and build credentials in protected storage that the web service cannot read. Restore and checksum a backup in an isolated staging environment before opening the school download paths.

Review the [distribution deployment guide](../white-label-apps/DEPLOYMENT_GUIDE.md) and [readiness report](../white-label-apps/FINAL_READINESS_REPORT.md) before enabling the service.
