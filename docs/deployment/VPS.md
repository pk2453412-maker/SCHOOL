# VPS deployment architecture (planned)

Production is not deployed or configured. The Phase 3 backup scripts are
unverified scaffolding and require operator setup and recovery testing.

## Target topology

- Nginx is the Internet-facing reverse proxy and routes configured hostnames
  to the shared Next.js application.
- Web, worker, PostgreSQL, and Redis services communicate on private Docker
  networks. Publish neither PostgreSQL nor Redis ports publicly.
- Use persistent PostgreSQL data and VPS bind mounts or named volumes for
  public and private storage. Keep private files outside Nginx static roots.
- Inject secrets from a protected deployment environment; never bake `.env`
  files or secrets into images.
- Enable restart policies, readiness/health checks, graceful shutdown, and
  structured log collection.
- Issue and renew HTTPS certificates with ACME (for example, certbot or an
  Nginx-integrated ACME client). Validate DNS, HTTP challenge routing, renewal,
  and reload behavior before accepting traffic.
- Configure and schedule the encrypted PostgreSQL/files backup scripts in
  [`infrastructure/scripts/`](../../infrastructure/scripts/). Use an isolated
  read-only backup role and off-host copies, then test recovery into disposable
  resources before production. See
  [`backup-recovery.md`](./backup-recovery.md).
- Configure and verify custom-domain ownership, TLS issuance, rate limits, and
  tenant-safe host resolution before mapping customer domains.

`infrastructure/nginx/` and `infrastructure/docker/` contain configuration
starting points, not a complete production deployment.
