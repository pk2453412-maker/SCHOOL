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
